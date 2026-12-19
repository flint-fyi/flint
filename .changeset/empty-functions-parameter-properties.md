---
"@flint.fyi/ts": patch
---

Fix `emptyFunctions` reporting empty constructors that declare parameter properties, such as `constructor(private readonly name: string) {}`.
