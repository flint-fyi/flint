---
"@flint.fyi/rule-tester": minor
---

Apply fixes over multiple passes in `RuleTester`, and accept an `output` array that lists the output of each pass.
A string `output` now fails when fixing takes more than one pass.
