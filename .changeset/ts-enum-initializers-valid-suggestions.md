---
"@flint.fyi/ts": patch
---

Fix `enumInitializers` suggestions producing invalid code: `assignStringValue` is no longer offered when a later member has no initializer, and string-literal member names are no longer double-quoted.
