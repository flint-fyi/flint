# tsrs binding

A Node.js addon that runs [tsrs](https://github.com/oxc-project/tsrs)'s API session inside Flint's process.
`createTsrsTransport` hands it to the client in the `tsrs` npm package, in place of the child process that client starts by default.

## Building

Install [Rust](https://rustup.rs), then run this from the repository's root:

```shell
pnpm --filter=typescript-language build:tsrs
```

rustup installs the toolchain pinned in `rust-toolchain.toml`.
The result is `packages/typescript-language/tsrs.node`, for the machine's own platform, with a copy in that platform's package in `packages/typescript-language/npm/`.
`loadTsrsBinding` loads `tsrs.node` whenever it exists, and otherwise the platform's package.

## Publishing

`@flint.fyi/typescript-language` lists one `@flint.fyi/tsrs-binding-<platform>` package per platform in its `optionalDependencies`, and package managers install only the one whose `os`, `cpu` and `libc` match.
The platforms are the ones the `tsrs` npm package publishes, apart from `win32-arm64`, which corosensei doesn't support:
`darwin-arm64`, `darwin-x64`, `linux-arm64-gnu`, `linux-arm64-musl`, `linux-x64-gnu`, `linux-x64-musl` and `win32-x64`.
Changesets releases them in a fixed group with `@flint.fyi/typescript-language`, so they always share its version.

`.github/workflows/build-tsrs-bindings.yaml` builds each platform on the runner that tsrs's own release workflow uses for it, and type checks a file with the result: in an Alpine container for musl, whose builds link with Zig on Ubuntu, as tsrs's do.
Each platform's build writes `THIRD-PARTY-NOTICES.txt`, with the licenses of the crates it links, next to the addon:

```shell
node packages/typescript-language/scripts/build-tsrs-binding.ts --platform linux-x64-musl --zig
```

Crates published without their license text, such as napi's, get it from `licenses/<repository name>.txt`, and the build fails for any other crate without one.
The release and package preview workflows run it, then `scripts/place-tsrs-bindings.ts` copies every platform's files into its package, and fails if any is missing, before packing.
Package previews reuse a platform's build until the binding's sources or that workflow change.
The release workflow publishes through npm's trusted publishing, which only works for packages that already exist on npm.
A new platform package therefore has to be published once by hand, with `release.yaml` set as its trusted publisher, before a release includes it.
A placeholder version without the addon is enough, as `@flint.fyi/typescript-language` depends on exact versions of its platform packages.
Publish them only through the release workflow otherwise, as packing a platform package doesn't check that its addon is there.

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
- tsrs reserves a fixed range of addresses on macOS and Linux x64, so loading programs through a second copy of the addon aborts the process there.
  Several sessions and worker threads can share one copy.
- On Linux arm64, the addon is built with tsrs's plain pointers, which take 8 bytes instead of 4.
  The compressed pointers' fixed range there, at 68-100 GiB, is already taken inside Node.js, so tsrs aborted on its first allocation.
- The addon doesn't build for Windows on Arm, which corosensei doesn't support.
  There, Flint can run in an x64 Node.js, which Windows emulates, once the package manager also installs x64 packages, such as with `x64` in pnpm's `supportedArchitectures.cpu`.
- The glibc Linux builds need glibc 2.35 or later, as tsrs's do.
