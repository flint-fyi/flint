---
"@flint.fyi/cli": patch
"@flint.fyi/core": minor
"@flint.fyi/typescript-language": minor
---

Adds [tsrs](https://github.com/oxc-project/tsrs) as an experimental alternative to TypeScript's own native process, for projects that install `tsrs` and set the `FLINT_EXPERIMENTAL_TYPESCRIPT_BACKEND=tsrs` environment variable.
If the native process answers a request to open files with a panic, Flint now starts a new process for the next files instead of failing all of them.
`flint --watch` now prints the error when it can't start a lint session, instead of waiting without output.
Languages can define `getCacheKey` to keep results cached under one backend from being reused under another.
