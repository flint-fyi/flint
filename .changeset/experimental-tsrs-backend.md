---
"@flint.fyi/cli": patch
"@flint.fyi/core": minor
"@flint.fyi/typescript-language": minor
---

Adds [tsrs](https://github.com/oxc-project/tsrs) as an experimental alternative to TypeScript's own native process, for projects that install `tsrs` and set the `FLINT_EXPERIMENTAL_TYPESCRIPT_BACKEND=tsrs` environment variable.
If the native process answers a request to open files with a panic, Flint now replaces that process, so later runs in watch mode and editors no longer keep failing.
`flint --watch` now prints errors that stop a lint run, and starts over on the next relevant change instead of only linting the changed files.
Languages can define `getCacheKey` to keep results cached under one backend from being reused under another.
