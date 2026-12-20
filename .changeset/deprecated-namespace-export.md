---
"@flint.fyi/ts": patch
---

`deprecated` no longer checks the name in `export * as name from "..."`, the same as `import * as name`.
Re-exporting a deprecated ambient module that way is no longer reported, but uses of the re-exported name still are.
