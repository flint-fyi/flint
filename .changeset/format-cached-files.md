---
"@flint.fyi/cli": patch
"@flint.fyi/core": patch
---

Skip formatting cached files that the formatter needed no changes to on the last run, unless the formatter, its config files, or installed packages changed since then.
