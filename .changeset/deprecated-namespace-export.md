---
"@flint.fyi/ts": patch
---

`deprecated` no longer checks the name in `export * as name from "..."`, the same as `import * as name`.
Re-exporting a deprecated module that way is no longer reported, but references to the re-exported name such as `name.value` still are.
