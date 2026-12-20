---
"@flint.fyi/core": patch
---

`writeToCache` skips writing when every file's results were restored from the cache and no cached file was deleted, so single and fixing runs with no changes leave the cache file untouched.
