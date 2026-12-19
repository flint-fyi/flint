---
"@flint.fyi/core": major
---

Stamped cache entries with the time their lint pass started, so files edited during linting are re-linted on the next run.
`FinalizedFileResults` requires a `timestamp`, and `finalizeFileResults` takes it as a parameter.
