---
"@flint.fyi/ts": patch
---

Fixed `ts/regexResultArrayGroups` fixes to produce `.groups!.name` so the fixed code type-checks when `groups` is possibly `undefined`.
In JavaScript files, the rule suggests `.groups.name` instead of fixing it.
