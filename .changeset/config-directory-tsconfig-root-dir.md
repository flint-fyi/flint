---
"@flint.fyi/core": minor
"@flint.fyi/typescript-language": minor
---

Pass the config file's directory to language file factories, and use it as the TypeScript project service's `tsconfigRootDir`, so projects are resolved from the config file instead of `process.cwd()`.
