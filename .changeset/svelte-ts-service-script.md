---
"@flint.fyi/svelte-language": patch
---

Fix relative `.svelte` imports reporting `TS6142: Module './Child.svelte' was resolved to ..., but '--jsx' is not set.` by reporting svelte2tsx's generated code to TypeScript as `.ts` instead of `.tsx`.
