---
"@flint.fyi/rule-tester": minor
---

Added `RuleTester#fuzz`, which runs a rule over code from a fast-check arbitrary and checks that it doesn't throw, reports ranges within the file, and produces fixes and suggestions that apply.
