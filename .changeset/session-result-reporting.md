---
"@flint.fyi/core": patch
---

Files that a failed lint pass left without fresh results are re-linted on the next `LintSession.lintChangedFiles` call.
