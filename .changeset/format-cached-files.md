---
"@flint.fyi/cli": patch
"@flint.fyi/core": patch
---

Skip formatting cached files that the formatter needed no changes to on the last run, unless the formatter or its config files changed since then.
