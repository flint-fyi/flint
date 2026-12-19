---
"@flint.fyi/ts": patch
---

Fixed `ts/regexResultArrayGroups` fixes to produce `.groups!.name` so the fixed code type-checks when `groups` is possibly `undefined`, and `.groups.name` in JavaScript files.
