---
"@flint.fyi/ts": patch
---

Fix `constructorGenericCalls` autofix leaving a bare generic type annotation, such as `const value: Map = new Map<string, number>();`, by removing the type annotation.
