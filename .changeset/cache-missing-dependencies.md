---
"@flint.fyi/cli": patch
"@flint.fyi/core": patch
"@flint.fyi/lsp": patch
"@flint.fyi/typescript-language": patch
---

The lint cache records each file's missing dependencies and re-lints the file once one of them exists.
The cache no longer treats the root package.json as a dependency of every file; languages report the package.json files each file depends on.
The TypeScript language leaves installed packages' files out of each file's dependencies, since package managers' install state files track installs.
Watch mode and the language server rebuild their lint session when an install changes those files.
