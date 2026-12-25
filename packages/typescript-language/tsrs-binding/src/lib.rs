//! Runs tsrs's API session inside Node.js, so that a request is a function call.

use std::cell::{Cell, OnceCell, RefCell};
use std::mem;
use std::ptr;
use std::sync::mpsc::{Sender, channel};
use std::sync::{Arc, Mutex, PoisonError};
use std::thread;

use corosensei::stack::DefaultStack;
use corosensei::{Coroutine, CoroutineResult, Yielder};
use memchr::memmem;
use napi::bindgen_prelude::*;
use napi::{Env, JsString, JsValue, sys};
use napi_derive::napi;
use serde::Deserialize;
use tsrs_api::{Handler as _, Response, SessionOptions};
use tsrs_api_transport::{CallbackConfig, CallbackFs, Caller, TransportError};
use tsrs_core::tspath::to_rooted_path;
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
    session: Arc<tsrs_api::Session>,
    method: String,
    payload: Vec<u8>,
    events: Sender<Event>,
}

thread_local! {
    /// The running coroutine's yielder, while this thread runs one.
    static YIELDER: Cell<Option<*const CallbackYielder>> = const { Cell::new(None) };

    /// Whether JavaScript is answering a callback that a thread of tsrs's pool may be waiting for.
    static ANSWERING_POOL: Cell<bool> = const { Cell::new(false) };

    /// Where this thread's sessions send the requests that it has to wait for.
    static JOBS: OnceCell<Sender<Job>> = const { OnceCell::new() };

    /// A stack to run the next request on.
    static STACK: Cell<Option<DefaultStack>> = const { Cell::new(None) };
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
    /// Empty once closed.
    session: RefCell<Option<Arc<tsrs_api::Session>>>,
    busy: Cell<bool>,
    /// Set once a request panicked, which may have poisoned locks that cleaning up takes: that would panic again, and
    /// abort Node.js.
    panicked: Cell<bool>,
}

#[napi]
impl Session {
    /// `callbacks` are file system operations in the format of `tsrs --api --callbacks`.
    #[napi(constructor)]
    pub fn new(
        cwd: String,
        callbacks: Vec<String>,
        case_sensitive: bool,
        run_external_code: bool,
    ) -> Result<Self> {
        // Node.js unloads addons when a worker thread that loaded them exits, while tsrs's own threads keep running.
        retain_current_module_for_unload_safety();

        let config = CallbackConfig::parse(&callbacks).map_err(Error::from_reason)?;
        let file_system = CallbackFs::new(Arc::new(osvfs::fs()), &config, Some(case_sensitive));
        let bridge = Arc::new(CallbackBridge::default());
        file_system.set_connection(Arc::<CallbackBridge>::clone(&bridge));

        let cwd = to_rooted_path(&cwd, &std::env::current_dir()?.to_string_lossy());
        // The library files are in the addon, so JavaScript is never asked for them.
        let file_system = Arc::new(bundled::wrap_fs(Arc::new(file_system)));
        let mut options = SessionOptions::new(cwd, bundled::default_lib_path(), file_system, true);
        options.run_external_code = run_external_code;
        options.content_mapper_spawner = Some(Arc::new(tsrs_contentmapper::ProcessSpawner));
        let session = RefCell::new(Some(tsrs_api::Session::new(options)));
        Ok(Session { bridge, session, busy: Cell::new(false), panicked: Cell::new(false) })
    }

    #[napi]
    pub fn request<'env>(
        &self,
        env: &'env Env,
        method: String,
        payload: String,
        answer_callback: AnswerCallback,
    ) -> Result<JsString<'env>> {
        match self.run(env, method, payload.into_bytes(), answer_callback)? {
            Response::Json(reply) if reply.is_ascii() => env.create_string_latin1(reply),
            Response::Json(reply) => env.create_string(reply),
            Response::Binary(reply) => env.create_string(String::from_utf8_lossy(&reply)),
        }
    }

    #[napi]
    pub fn request_binary(
        &self,
        env: &Env,
        method: String,
        payload: &[u8],
        answer_callback: AnswerCallback,
    ) -> Result<Buffer> {
        Ok(match self.run(env, method, payload.to_vec(), answer_callback)? {
            Response::Json(reply) => reply.into_bytes().into(),
            Response::Binary(reply) => reply.into(),
        })
    }

    /// Closing from a callback waits for the request that made it, which may hold locks that closing takes.
    #[napi]
    pub fn close(&self) {
        if let Some(session) = self.session.take()
            && !self.busy.get()
            && !self.panicked.get()
        {
            session.close();
        }
    }

    fn run(
        &self,
        env: &Env,
        method: String,
        payload: Vec<u8>,
        answer_callback: AnswerCallback,
    ) -> Result<Response> {
        let Some(session) = self.session.borrow().clone() else {
            return Err(Error::from_reason("this tsrs session is closed"));
        };
        // Every thread of the pool, which all sessions share, may be waiting for the callback.
        if self.busy.get() || ANSWERING_POOL.get() {
            return Err(Error::from_reason(
                "tsrs can't be asked anything while it waits for a callback",
            ));
        }
        self.busy.set(true);
        let threw = Cell::new(false);
        let answer = |callback: Callback| -> Answer {
            call_javascript(env, &answer_callback, &callback).map_err(|error| {
                threw.set(true);
                error.to_string()
            })
        };
        let reply = if runs_on_one_thread(&method, &payload) {
            run_here(Arc::clone(&session), method, payload, answer)
        } else {
            self.run_on_session_thread(Arc::clone(&session), method, payload, answer)
        };
        self.busy.set(false);
        // tsrs panics when a callback throws.
        if threw.get() || has_panicked(&reply) {
            self.panicked.set(true);
            // Whichever reference is dropped last would clean up, so this one never is.
            mem::forget(session);
        } else if self.session.borrow().is_none() && !self.panicked.get() {
            session.close();
        }
        if threw.get() {
            // JavaScript throws what the callback did once this returns.
            return Err(Error::new(Status::PendingException, "a callback threw"));
        }
        reply.map_err(Error::from_reason)
    }

    fn run_on_session_thread(
        &self,
        session: Arc<tsrs_api::Session>,
        method: String,
        payload: Vec<u8>,
        answer: impl Fn(Callback) -> Answer,
    ) -> Reply {
        let (events, received) = channel();
        self.bridge.set_events(Some(events.clone()));
        let job = Job { session, method, payload, events };
        let sent = JOBS.with(|jobs| match jobs.get() {
            Some(jobs) => jobs.send(job).map_err(|error| error.to_string()),
            None => start_thread().map_err(|error| error.to_string()).and_then(|started| {
                jobs.get_or_init(|| started).send(job).map_err(|error| error.to_string())
            }),
        });
        let reply = sent.and_then(|()| {
            loop {
                match received.recv() {
                    Ok(Event::Callback(callback, sender)) => {
                        ANSWERING_POOL.set(true);
                        let _ = sender.send(answer(callback));
                        ANSWERING_POOL.set(false);
                    }
                    Ok(Event::Reply(reply)) => return reply,
                    Err(error) => return Err(error.to_string()),
                }
            }
        });
        self.bridge.set_events(None);
        reply
    }
}

impl Drop for Session {
    fn drop(&mut self) {
        self.close();
    }
}

/// Leaves what the callback throws pending. That is how a worker that is being terminated stops, as it would go on
/// running JavaScript if the exception were cleared. Node.js refuses further calls until then.
fn call_javascript(env: &Env, function: &AnswerCallback, callback: &Callback) -> Result<Vec<u8>> {
    // Without a scope, every answer would stay in memory until the request ends.
    env.run_in_scope(|| {
        let arguments =
            [env.create_string(&callback.name)?.raw(), env.create_string(&callback.payload)?.raw()];
        let mut result = ptr::null_mut();
        // SAFETY: this is JavaScript's thread, and every value belongs to the request that it is running.
        unsafe {
            let status = sys::napi_call_function(
                env.raw(),
                function.raw(),
                function.raw(),
                arguments.len(),
                arguments.as_ptr(),
                &raw mut result,
            );
            if status != sys::Status::napi_ok {
                return Err(Error::new(Status::from(status), "a callback threw"));
            }
            String::from_napi_value(env.raw(), result).map(String::into_bytes)
        }
    })
}

/// Whether tsrs handles a request without its thread pool. Others, such as loading programs, can read files there.
/// Only JavaScript's thread can answer the callbacks for those, so it has to wait for another thread rather than be the
/// one running the request. Methods that aren't listed only take longer.
fn runs_on_one_thread(method: &str, payload: &[u8]) -> bool {
    #[derive(Deserialize)]
    struct Batch<'a> {
        #[serde(borrow)]
        requests: Vec<BatchedRequest<'a>>,
    }

    #[derive(Deserialize)]
    struct BatchedRequest<'a> {
        method: &'a str,
    }

    if method == "batchRequests" {
        return serde_json::from_slice::<Batch>(payload).is_ok_and(|batch| {
            batch.requests.iter().all(|request| is_frequent_query(request.method))
        });
    }
    is_frequent_query(method)
}

/// The requests that Flint makes most.
fn is_frequent_query(method: &str) -> bool {
    matches!(
        method,
        "getAliasedSymbol"
            | "getApparentType"
            | "getAwaitedType"
            | "getBaseConstraintOfType"
            | "getBaseTypes"
            | "getContextualType"
            | "getImmediateAliasedSymbol"
            | "getJsDocTags"
            | "getNonMissingTypeOfSymbol"
            | "getParametersOfSignature"
            | "getPropertyOfType"
            | "getResolvedSignature"
            | "getReturnTypeOfSignature"
            | "getShorthandAssignmentValueSymbol"
            | "getSignaturesOfType"
            | "getSourceFile"
            | "getSourceFileMetadata"
            | "getSymbolAtLocation"
            | "getSymbolOfType"
            | "getSymbolsAtLocations"
            | "getTargetOfType"
            | "getTypeArguments"
            | "getTypeAtLocation"
            | "getTypeAtLocations"
            | "getTypesOfSymbols"
            | "getTypesOfType"
            | "isArrayType"
    )
}

/// Runs a request on the current thread, on a stack deep enough for it. JavaScript only ever runs on the thread's own
/// stack: a callback suspends the request until it is answered.
fn run_here(
    session: Arc<tsrs_api::Session>,
    method: String,
    payload: Vec<u8>,
    answer: impl Fn(Callback) -> Answer,
) -> Reply {
    let stack = match STACK.take() {
        Some(stack) => stack,
        None => DefaultStack::new(STACK_SIZE).map_err(|error| error.to_string())?,
    };
    let mut coroutine = Coroutine::with_stack(stack, move |yielder: &CallbackYielder, _| {
        YIELDER.set(Some(ptr::from_ref(yielder)));
        let reply = handle(&session, &method, &payload);
        YIELDER.set(None);
        reply
    });
    let mut input = None;
    loop {
        match coroutine.resume(input) {
            CoroutineResult::Return(reply) => {
                STACK.set(Some(coroutine.into_stack()));
                return reply;
            }
            CoroutineResult::Yield(callback) => input = Some(answer(callback)),
        }
    }
}

/// Starts the thread that runs the requests which this one has to wait for, until this one ends.
fn start_thread() -> std::io::Result<Sender<Job>> {
    let (jobs, received) = channel::<Job>();
    thread::Builder::new().name("tsrs".into()).stack_size(STACK_SIZE).spawn(move || {
        for Job { session, method, payload, events } in received {
            let _ = events.send(Event::Reply(handle(&session, &method, &payload)));
        }
    })?;
    Ok(jobs)
}

/// tsrs turns a panic into an error that starts with `panic: `, also for each request of a batch.
fn has_panicked(reply: &Reply) -> bool {
    match reply {
        Err(error) => error.starts_with("panic: "),
        Ok(Response::Json(reply)) => {
            memmem::find(reply.as_bytes(), br#","error":"panic: "#).is_some()
        }
        Ok(Response::Binary(_)) => false,
    }
}

fn handle(session: &tsrs_api::Session, method: &str, payload: &[u8]) -> Reply {
    session.handle_request(method, payload).map_err(|error| error.to_string())
}
