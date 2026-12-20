---
"@flint.fyi/plugin-flint": patch
"@flint.fyi/typescript-language": minor
---

Type information now comes from [tsrs](https://github.com/oxc-project/tsrs), a Rust port of TypeScript 7.1, instead of TypeScript's own native process.
If that process answers a request to open files with a panic, Flint now replaces it, so later runs in watch mode and editors no longer keep failing.
