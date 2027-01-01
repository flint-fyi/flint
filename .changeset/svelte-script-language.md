---
"@flint.fyi/svelte-language": patch
---

Type SvelteKit's `data` and `form` props from `./$types`, instead of as `any`.
Check `.svelte` files without `lang="ts"` as JavaScript, so their type errors are only reported with `checkJs`.
