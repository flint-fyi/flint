---
"@flint.fyi/plugin-flint": patch
"@flint.fyi/svelte-language": patch
"@flint.fyi/typescript-language": minor
---

Type information now comes from [tsrs](https://github.com/oxc-project/tsrs), a Rust port of TypeScript 7.1, instead of TypeScript's own native process.
tsrs runs inside Flint's process, through a native addon.
`@flint.fyi/svelte-language` parses Svelte scripts with tsrs too, through a separate tsrs process.
The `flint/getStartSourceFile` and `flint/nodePropertyInChecks` rules recognize nodes from its types.
If tsrs answers a request to open files with a panic, Flint now starts a new session, so later runs in watch mode and editors no longer keep failing.
