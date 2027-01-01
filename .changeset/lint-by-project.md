---
"@flint.fyi/core": patch
"@flint.fyi/typescript-language": patch
"@flint.fyi/volar-language": patch
---

Reduce peak memory when linting multiple TypeScript projects by releasing each project's files before opening the next group.
Rules still share one setup and teardown across the lint pass.
