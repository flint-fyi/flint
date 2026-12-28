---
"@flint.fyi/ts": patch
---

Only treat `&&` and `||` operands as being in a boolean context when the logical expression itself is in a boolean context, so `unnecessaryBooleanCasts` and `regexTestMethods` no longer report or fix values such as `const value = !!a || b;`.
