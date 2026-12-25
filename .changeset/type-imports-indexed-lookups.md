---
"@flint.fyi/ts": patch
---

Speed up `typeImports` by looking up imported names in a map instead of scanning every import for each identifier.
