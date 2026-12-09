---
"@flint.fyi/core": minor
"@flint.fyi/rule-tester": patch
"@flint.fyi/typescript-language": patch
---

Language file factories can create unparsed files for source text that failed to parse: such a file has language reports but no services or `runFileVisitors`, and rules don't visit it.
