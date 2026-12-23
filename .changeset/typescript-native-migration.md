---
"@flint.fyi/astro": minor
"@flint.fyi/astro-language": minor
"@flint.fyi/browser": minor
"@flint.fyi/cli": patch
"@flint.fyi/css": patch
"@flint.fyi/css-language": patch
"@flint.fyi/jsx": minor
"@flint.fyi/next": patch
"@flint.fyi/node": minor
"@flint.fyi/nuxt": patch
"@flint.fyi/plugin-flint": minor
"@flint.fyi/react": patch
"@flint.fyi/rule-tester": minor
"@flint.fyi/solid": patch
"@flint.fyi/svelte": minor
"@flint.fyi/svelte-language": minor
"@flint.fyi/ts": minor
"@flint.fyi/typescript-language": minor
"@flint.fyi/vitest": minor
"@flint.fyi/vue": minor
"@flint.fyi/vue-language": minor
"flint": patch
---

Migrated type-aware linting from the TypeScript 6 compiler API to TypeScript 7.1's native synchronous API, installed as the `typescript-native` alias of `typescript@7.1.2`.
Rules receive native `Program`, `Checker`, and AST objects, and `@flint.fyi/typescript-language` exports generated discriminated `AST` union types in place of TypeScript 6's `ts.Node` interfaces.
The native API's own exports, such as `SyntaxKind` and `TypeFlags`, are re-exported from `@flint.fyi/typescript-language/native/ast` and `@flint.fyi/typescript-language/native/sync`, so plugins do not need to install TypeScript's native package themselves.
`@flint.fyi/typescript-language`'s new `registerTypeScriptTransport` connects type-aware linting to TypeScript through something other than a TypeScript process, such as TypeScript's WebAssembly build in a browser.
Rules do not visit the nodes TypeScript reparses from JSDoc in JavaScript files, nor the nodes it synthesizes in TypeScript files, such as the `export` modifiers of nested namespaces.
Properties such as `type`, `modifiers`, `parameters`, and `statements` can still hold those nodes, which have `NodeFlags.Reparsed` set.
Astro, Svelte, and Vue files are type-checked through TypeScript content mappers spawned from each language package's new `./content-mapper` entry, so `@flint.fyi/volar-language` and `@flint.fyi/ts-patch` are no longer published.
Flint packages no longer depend on TypeScript 6: `@flint.fyi/svelte-language` now parses Svelte scripts with `svelte2tsx`'s TypeScript 7 entry point.
TypeScript only runs content mappers, including ones a `tsconfig.json` names, once a Flint plugin has registered one.
`RuleTester` now requires an `afterAll` hook, from its options or the calling scope, to dispose native TypeScript sessions after each described rule.
