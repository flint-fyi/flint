---
"@flint.fyi/ts": minor
---

Default `namespaceDeclarations`'s `allowDefinitionFiles` option to `true`, matching typescript-eslint's `no-namespace`, so namespaces in `.d.ts` files such as SvelteKit's `declare namespace App` are no longer reported.
Set `allowDefinitionFiles: false` to keep reporting them.
