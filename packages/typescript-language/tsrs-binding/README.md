# tsrs binding

A Node.js addon that runs [tsrs](https://github.com/oxc-project/tsrs)'s API session inside Flint's process.
`createTsrsTransport` hands it to the client in the `tsrs` npm package, in place of the child process that client starts by default.

## Building

Install [Rust](https://rustup.rs), then run this from the repository's root:

```shell
pnpm --filter=typescript-language build:tsrs
```

rustup installs the toolchain pinned in `rust-toolchain.toml`.
The result is `packages/typescript-language/tsrs.node`, for the machine's own platform.

The `tsrs_*` crates have to be updated together with the `tsrs` npm package, as its client decodes their replies.

## How requests run

- Nearly all requests ask a checker about one file's nodes, types and symbols, and run on JavaScript's own thread.
  Waking another thread and sleeping until it answers takes longer than most of these requests do.
- They run on a separate 512 MiB stack, the size `tsrs --api` uses, as type checking recurses far deeper than Node.js's stack allows.
  If one needs a file from JavaScript, it is suspended and JavaScript runs on its usual stack until it has the answer.
- Other requests, such as loading programs, parsing configs and getting diagnostics, run on a second thread while JavaScript's waits.
  tsrs can read files for those on its thread pool, and only JavaScript's thread can answer those reads.

Sessions of one JavaScript thread share its stack and its second thread.
Every session in the process shares tsrs's thread pool:

- While JavaScript answers a read for one session, its thread can't make requests to others, as the whole pool may be waiting for that answer.
- A slow answer in one worker thread delays loading programs in the others.

## Limits

- A panic unwinds to the session, which answers with a `panic: ` error.
  A stack overflow or running out of memory ends the whole process, where it would otherwise end only the child process.
  A stack overflow prints no message.
- Once a request panicked or a callback threw, closing the session doesn't clean it up, as tsrs could panic again and end the process.
  Its memory and content mapper processes stay until Flint exits.
- tsrs reserves a fixed range of addresses on Linux and macOS, so loading programs through a second copy of the addon aborts the process there.
  Several sessions and worker threads can share one copy.
- The addon doesn't build for Windows on Arm, which corosensei doesn't support, and is untested on Linux with musl.
- Publishing the addon would need the license notices of tsrs and the crates it is built from.
