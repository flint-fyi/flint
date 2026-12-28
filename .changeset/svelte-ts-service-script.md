---
"@flint.fyi/svelte-language": patch
---

Fix TypeScript misreading `.svelte` files by reporting svelte2tsx's generated code to TypeScript as `.ts` instead of `.tsx`.
Relative `.svelte` imports no longer report `TS6142: Module './Child.svelte' was resolved to ..., but '--jsx' is not set.`, and generic arrow functions such as `<T>(value: T) => value` and generic snippets such as `{#snippet row<T>(item: T)}` no longer parse as JSX.
