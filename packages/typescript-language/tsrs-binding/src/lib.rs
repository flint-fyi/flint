//! Runs tsrs's API session inside Node.js, so that a request is a function call.

use std::cell::Cell;
use std::sync::mpsc::{Receiver, Sender, channel};
use std::sync::{Arc, Mutex, PoisonError};
use std::thread;

use corosensei::stack::DefaultStack;
use corosensei::{Coroutine, CoroutineResult, Yielder};
use napi::bindgen_prelude::*;
use napi::{Env, JsString};
use napi_derive::napi;
use tsrs_api::{Handler as _, Response, SessionOptions};
use tsrs_api_transport::{CallbackConfig, CallbackFs, Caller, TransportError};
use tsrs_vfs::{bundled, osvfs};

#[global_allocator]
static ALLOCATOR: mimalloc_safe::MiMalloc = mimalloc_safe::MiMalloc;

/// What `tsrs --api` runs on, as type checking recurses deeply.
const STACK_SIZE: usize = 512 << 20;

type Reply = std::result::Result<Response, String>;
type Answer = std::result::Result<Vec<u8>, String>;
type AnswerCallback<'a> = Function<'a, FnArgs<(String, String)>, String>;
type CallbackYielder = Yielder<Option<Answer>, Callback>;

/// A file system operation that JavaScript has to answer before tsrs can go on.
struct Callback {
    name: String,
    payload: String,
}

enum Event {
    Callback(Callback, Sender<Answer>),
    Reply(Reply),
}

struct Job {
    method: String,
    payload: String,
    events: Sender<Event>,
}

thread_local! {
    /// The running coroutine's yielder, while this thread runs one.
    static YIELDER: Cell<Option<*const CallbackYielder>> = const { Cell::new(None) };
}

/// Brings tsrs's callbacks to the thread that JavaScript runs on.
#[derive(Default)]
struct CallbackBridge {
    /// Set while JavaScript waits for the session thread.
    events: Mutex<Option<Sender<Event>>>,
}

impl CallbackBridge {
    fn set_events(&self, events: Option<Sender<Event>>) {
        *self.events.lock().unwrap_or_else(PoisonError::into_inner) = events;
    }

    fn answer(&self, callback: Callback) -> Answer {
        if let Some(yielder) = YIELDER.take() {
            // SAFETY: this is only set while the coroutine that owns the yielder runs on this thread.
            let answer = unsafe { &*yielder }.suspend(callback);
            YIELDER.set(Some(yielder));
            return answer.expect("callbacks are resumed with an answer");
        }
        let events = self.events.lock().unwrap_or_else(PoisonError::into_inner).clone();
        let (sender, receiver) = channel();
        events
            .and_then(|events| events.send(Event::Callback(callback, sender)).ok())
            .and_then(|()| receiver.recv().ok())
            .unwrap_or_else(|| Err("JavaScript isn't waiting for file system callbacks".into()))
    }
}

impl Caller for CallbackBridge {
    fn call(
        &self,
        method: &str,
        params: Option<&[u8]>,
    ) -> std::result::Result<Vec<u8>, TransportError> {
        let payload = String::from_utf8_lossy(params.unwrap_or(b"null")).into_owned();
        self.answer(Callback { name: method.into(), payload }).map_err(TransportError::Unexpected)
    }

    fn notify(&self, _: &str, _: Option<&[u8]>) -> std::result::Result<(), TransportError> {
        Ok(())
    }
}

#[napi]
pub struct Session {
    bridge: Arc<CallbackBridge>,
    jobs: Sender<Job>,
    session: Arc<tsrs_api::Session>,
    /// Empty while a request runs.
    stack: Cell<Option<DefaultStack>>,
}

#[napi]
impl Session {
    /// `callbacks` are file system operations in the format of `tsrs --api --callbacks`.
    #[napi(constructor)]
    pub fn new(cwd: String, callbacks: Vec<String>, run_external_code: bool) -> Result<Self> {
        let os = osvfs::fs();
        let case_sensitive = os.use_case_sensitive_file_names();
        let config = CallbackConfig::parse(&callbacks).map_err(Error::from_reason)?;
        let file_system = CallbackFs::new(Arc::new(os), &config, Some(case_sensitive));
        let bridge = Arc::new(CallbackBridge::default());
        file_system.set_connection(Arc::<CallbackBridge>::clone(&bridge));

        // The library files are in the addon, so JavaScript is never asked for them.
        let file_system = Arc::new(bundled::wrap_fs(Arc::new(file_system)));
        let mut options = SessionOptions::new(cwd, bundled::default_lib_path(), file_system, true);
        options.run_external_code = run_external_code;
        options.content_mapper_spawner = Some(Arc::new(tsrs_contentmapper::ProcessSpawner));
        let session = tsrs_api::Session::new(options);

        let (jobs, received) = channel();
        let thread_session = Arc::clone(&session);
        thread::Builder::new()
            .name("tsrs".into())
            .stack_size(STACK_SIZE)
            .spawn(move || serve(&thread_session, &received))?;
        let stack = Cell::new(Some(DefaultStack::new(STACK_SIZE)?));
        Ok(Session { bridge, jobs, session, stack })
    }

    #[napi]
    pub fn request<'env>(
        &self,
        env: &'env Env,
        method: String,
        payload: String,
        answer_callback: AnswerCallback,
    ) -> Result<JsString<'env>> {
        match self.run(method, payload, answer_callback)? {
            Response::Json(reply) if reply.is_ascii() => env.create_string_latin1(reply),
            Response::Json(reply) => env.create_string(reply),
            Response::Binary(reply) => env.create_string(String::from_utf8_lossy(&reply)),
        }
    }

    #[napi]
    pub fn request_binary(
        &self,
        method: String,
        payload: &[u8],
        answer_callback: AnswerCallback,
    ) -> Result<Buffer> {
        let payload = String::from_utf8_lossy(payload).into_owned();
        Ok(match self.run(method, payload, answer_callback)? {
            Response::Json(reply) => reply.into_bytes().into(),
            Response::Binary(reply) => reply.into(),
        })
    }

    #[napi]
    pub fn close(&self) {
        self.session.close();
    }

    fn run(
        &self,
        method: String,
        payload: String,
        answer_callback: AnswerCallback,
    ) -> Result<Response> {
        let stack = self.stack.take().ok_or_else(|| {
            Error::from_reason("tsrs can't be asked anything while it waits for a callback")
        })?;
        let answer = |callback: Callback| -> Answer {
            answer_callback
                .call((callback.name, callback.payload).into())
                .map(String::into_bytes)
                .map_err(|error| error.reason.to_string())
        };
        let (reply, stack) = if runs_on_one_thread(&method) {
            run_here(stack, Arc::clone(&self.session), method, payload, answer)
        } else {
            (self.run_on_session_thread(method, payload, answer), stack)
        };
        self.stack.set(Some(stack));
        reply.map_err(Error::from_reason)
    }

    fn run_on_session_thread(
        &self,
        method: String,
        payload: String,
        answer: impl Fn(Callback) -> Answer,
    ) -> Reply {
        let (events, received) = channel();
        self.bridge.set_events(Some(events.clone()));
        let sent = self.jobs.send(Job { method, payload, events });
        let reply = loop {
            match sent.as_ref().ok().and_then(|()| received.recv().ok()) {
                Some(Event::Callback(callback, sender)) => {
                    let _ = sender.send(answer(callback));
                }
                Some(Event::Reply(reply)) => break reply,
                None => break Err("the tsrs session thread ended".into()),
            }
        };
        self.bridge.set_events(None);
        reply
    }
}

impl Drop for Session {
    fn drop(&mut self) {
        self.session.close();
    }
}

/// Whether a request leaves tsrs's thread pool alone. Others, such as loading programs, parsing configs and checking a
/// whole program, can read files there. Only JavaScript's thread can answer the callbacks for those, so it has to wait
/// for another thread rather than be the one running the request.
fn runs_on_one_thread(method: &str) -> bool {
    method == "batchRequests"
        || method.starts_with("is")
        || method.starts_with("get")
            && !method.ends_with("Diagnostics")
            && !method.ends_with("Emit")
}

/// Runs a request on the current thread, on a stack deep enough for it. JavaScript only ever runs on the thread's own
/// stack: a callback suspends the request until it is answered.
fn run_here(
    stack: DefaultStack,
    session: Arc<tsrs_api::Session>,
    method: String,
    payload: String,
    answer: impl Fn(Callback) -> Answer,
) -> (Reply, DefaultStack) {
    let mut coroutine = Coroutine::with_stack(stack, move |yielder: &CallbackYielder, _| {
        YIELDER.set(Some(std::ptr::from_ref(yielder)));
        let reply = handle(&session, &method, &payload);
        YIELDER.set(None);
        reply
    });
    let mut input = None;
    loop {
        match coroutine.resume(input) {
            CoroutineResult::Return(reply) => return (reply, coroutine.into_stack()),
            CoroutineResult::Yield(callback) => input = Some(answer(callback)),
        }
    }
}

fn serve(session: &tsrs_api::Session, jobs: &Receiver<Job>) {
    for Job { method, payload, events } in jobs {
        let _ = events.send(Event::Reply(handle(session, &method, &payload)));
    }
}

/// tsrs turns a panic into an error that starts with `panic: `.
fn handle(session: &tsrs_api::Session, method: &str, payload: &str) -> Reply {
    session.handle_request(method, payload.as_bytes()).map_err(|error| error.to_string())
}
