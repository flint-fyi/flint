---
"@flint.fyi/core": patch
---

Fixed a rule with `presets: []` widening its plugin's preset names to `string`, which made each preset possibly `undefined`.
