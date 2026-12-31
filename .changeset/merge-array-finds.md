---
"@flint.fyi/rule-data": patch
"@flint.fyi/ts": minor
---

Removed `ts/arrayFinds` because `ts/arrayFilteredFinds` already reports `.filter()[0]`.
`ts/arrayFilteredFinds` is in the `stylistic` presets instead of `logical`, and fixes `.filter()[0]`, `.filter().at(0)`, and `.filter().shift()` to `.find()`.
It suggests `.findLast()` only when the project's TypeScript `lib` includes it.
Replace references to `arrayFinds` in your configuration with `arrayFilteredFinds`.
