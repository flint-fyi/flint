---
"@flint.fyi/ts": patch
"@flint.fyi/typescript-language": patch
"@flint.fyi/volar-language": patch
---

Prevent `constructorGenericCalls` from moving type arguments onto variables generated for Vue's `export default` and `defineExpose`.
Avoid false positives from `anyAssignments`, `functionNameMatches`, and `objectShorthand` on generated assignments in Vue and Svelte.
