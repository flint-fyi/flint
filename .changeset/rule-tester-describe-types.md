---
"@flint.fyi/plugin-flint": patch
---

Fix rules for test cases, such as `testCaseDuplicates`, to use types to find `RuleTester` `describe` calls, including destructured and bound ones, and to ignore other `describe` calls.
