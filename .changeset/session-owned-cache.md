---
"@flint.fyi/cli": patch
"@flint.fyi/core": minor
---

Breaking: removed `runConfig`, `runConfigFixing`, and `lintSessionWithCache` from `@flint.fyi/core`.
Use one `LintSession` instead: `session.lint({ checkpoint })` takes a cache checkpoint, lints only the files it reports as changed, and returns the results.
Callers read the cache with the newly exported `readFromCache` and write it by passing `session.getResults()` to `writeToCache`.
`restoreCachedResults` is no longer public.
