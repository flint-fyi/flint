---
"@flint.fyi/cli": patch
"@flint.fyi/core": minor
"@flint.fyi/typescript-language": minor
---

Adds [tsrs](https://github.com/oxc-project/tsrs) as an experimental alternative to TypeScript's own native process, for projects that install `tsrs` and set the `FLINT_EXPERIMENTAL_TYPESCRIPT_BACKEND=tsrs` environment variable.
Languages can define `getCacheKey` to keep results cached under one backend from being reused under another.
