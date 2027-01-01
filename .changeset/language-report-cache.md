---
"@flint.fyi/cli": patch
"@flint.fyi/core": patch
---

Invalidates cached lint results when switching `--skip-language-reports` on or off so that language diagnostics and exit codes match the current run.
When manually constructed results omit `skipLanguageReports`, `writeToCache` leaves the cache untouched.
