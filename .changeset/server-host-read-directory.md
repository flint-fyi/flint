---
"@flint.fyi/core": patch
"@flint.fyi/typescript-language": patch
---

Skip looping symlinks, and treat directories that can't be read as empty when loading TypeScript projects, instead of crashing the run.
