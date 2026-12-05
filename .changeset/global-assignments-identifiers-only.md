---
"@flint.fyi/ts": patch
---

Only report identifiers in `globalAssignments`, so property assignments on globals such as `document.cookie = "a=b"` are no longer reported.
