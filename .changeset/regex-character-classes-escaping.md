---
"@flint.fyi/ts": patch
---

Fix `regexCharacterClasses` fixes producing invalid regular expressions by escaping `&` in `v` flag character classes and not escaping reserved double punctuators without the `v` flag.
