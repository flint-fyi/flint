---
"@flint.fyi/plugin-flint": patch
"@flint.fyi/svelte-language": patch
"@flint.fyi/typescript-language": minor
---

Type information now comes from [tsrs](https://github.com/oxc-project/tsrs), a Rust port of TypeScript 7.1, instead of TypeScript's own native process.
`@flint.fyi/svelte-language` parses Svelte scripts with tsrs too.
The `flint/getStartSourceFile` and `flint/nodePropertyInChecks` rules recognize nodes from its types.
Flint no longer runs on FreeBSD x64 or Android arm64, which tsrs has no binaries for.
If that process answers a request to open files with a panic, Flint now replaces it, so later runs in watch mode and editors no longer keep failing.
