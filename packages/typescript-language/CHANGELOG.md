# @flint.fyi/typescript-language

## 0.23.1

### Patch Changes

- [#4342](https://github.com/flint-fyi/flint/pull/4342) [`261af81`](https://github.com/flint-fyi/flint/commit/261af8189a517beedcd7f949b394b217c559050a) - Add an `isBlockScopedDeclaration` helper for checking whether a statement declares a name scoped to its enclosing block.

- [#4342](https://github.com/flint-fyi/flint/pull/4342) [`261af81`](https://github.com/flint-fyi/flint/commit/261af8189a517beedcd7f949b394b217c559050a) - Add `getPrecedence`, `Precedence`, and `wrapInParenthesesIfNeeded` helpers for parenthesizing expressions moved into a new position.

- [#4342](https://github.com/flint-fyi/flint/pull/4342) [`261af81`](https://github.com/flint-fyi/flint/commit/261af8189a517beedcd7f949b394b217c559050a) - Add `addLeadingSemicolonIfNeeded` and `replaceStatement` helpers for changes that replace or remove code at the start of a statement without relying on automatic semicolon insertion.

- [#4342](https://github.com/flint-fyi/flint/pull/4342) [`261af81`](https://github.com/flint-fyi/flint/commit/261af8189a517beedcd7f949b394b217c559050a) - Add a `getStatementList` helper for finding the list of statements that directly contains a node.

- [#4340](https://github.com/flint-fyi/flint/pull/4340) [`5d6ec45`](https://github.com/flint-fyi/flint/commit/5d6ec457dcff19b02a930b18fbf61812c0094527) - Language file factories can create unparsed files for source text that failed to parse: such a file has language reports but no services or `runFileVisitors`, and rules don't visit it.
- Updated dependencies [[`dd52989`](https://github.com/flint-fyi/flint/commit/dd52989c388d978a94cb1e715fee5881546801db), [`383c1d7`](https://github.com/flint-fyi/flint/commit/383c1d73f237196b28763743a6e44397c2ad3f66), [`a906a59`](https://github.com/flint-fyi/flint/commit/a906a59f8830674d4f7816d603355d155e28b934), [`9d82cf3`](https://github.com/flint-fyi/flint/commit/9d82cf37d0df7410455a24e4f9eb7350616446e7), [`5d6ec45`](https://github.com/flint-fyi/flint/commit/5d6ec457dcff19b02a930b18fbf61812c0094527)]:
  - @flint.fyi/core@0.33.0

## 0.23.0

### Minor Changes

- [#4216](https://github.com/flint-fyi/flint/pull/4216) [`496e0c3`](https://github.com/flint-fyi/flint/commit/496e0c3c403603716f1926a35b1f42be2b60143b) - Groups rule visitors in core, so each file's `runFileVisitors` receives subscriptions grouped by node name, and adds `getFileVisitorSubscriptions` for ASTs whose nodes are not named by `node.type`.

- [#4178](https://github.com/flint-fyi/flint/pull/4178) [`4ef34fb`](https://github.com/flint-fyi/flint/commit/4ef34fb01f31c751eaa0f0e6092e5b0388fd44ed) - Require a `kind` on language reports that marks whether each one comes from parsing (`"syntax"`) or later analysis (`"semantic"`).

- [#4361](https://github.com/flint-fyi/flint/pull/4361) [`23843e6`](https://github.com/flint-fyi/flint/commit/23843e6c9261601e9485ff9c4acd045838ad0434) - Default `createRuleTesterTSConfig` to `module` and `moduleResolution` of `"nodenext"` instead of `moduleResolution` of `"bundler"`.
  Test cases that import relative files need file extensions, and fixture packages under `node_modules` need a `package.json`.

### Patch Changes

- [#4141](https://github.com/flint-fyi/flint/pull/4141) [`9c0e756`](https://github.com/flint-fyi/flint/commit/9c0e756d4e77a1841fce18b0f0077278fa9d5b96) - Removes `AnyLanguage`, `AnyLanguageFile`, and `AnyLanguageFileFactory`: each rule's `setup` returns an `addFileVisitors` bound to its language's node and service types, so the runner never handles erased types.
  `LanguageFile` no longer exposes `services`, which only its language and that language's rules can read, and `Language.extendServices` creates views for rules that use services only some files provide.

  Language authors also see these type changes:

  - `LanguageFile.runFileVisitors` takes no arguments, because each rule adds its visitors to a file through `addFileVisitors`.
  - `FileVisitorSubscription` is a `(node) => void` function instead of `{ services, visitor }`.
  - `FileVisitors` is an object of `(node) => void` functions keyed by node name instead of `{ services, visitors }`.
  - `GroupedFileVisitors`, `LanguageFile`, `LanguageFileBase`, `LanguageFileFactory`, and `SubscriptionsByName` no longer take a services type parameter.

- [#4256](https://github.com/flint-fyi/flint/pull/4256) [`a820cf6`](https://github.com/flint-fyi/flint/commit/a820cf64c391273ebbcf24ba86084c4376112988) - Keep file locations and code frames out of language report text, so editors show only the message, and have CLI presenters format each language report's location and code frame from its file path and range.
- Updated dependencies [[`0296522`](https://github.com/flint-fyi/flint/commit/0296522105ea64956eb5165f3d3d963f2f649967), [`9152680`](https://github.com/flint-fyi/flint/commit/9152680f02480173726484a7353234d824ce6955), [`496e0c3`](https://github.com/flint-fyi/flint/commit/496e0c3c403603716f1926a35b1f42be2b60143b), [`9c0e756`](https://github.com/flint-fyi/flint/commit/9c0e756d4e77a1841fce18b0f0077278fa9d5b96), [`4ef34fb`](https://github.com/flint-fyi/flint/commit/4ef34fb01f31c751eaa0f0e6092e5b0388fd44ed), [`a820cf6`](https://github.com/flint-fyi/flint/commit/a820cf64c391273ebbcf24ba86084c4376112988), [`59f3977`](https://github.com/flint-fyi/flint/commit/59f3977a45d6029f7f062fc667cbdfa4e6f56170), [`59f3977`](https://github.com/flint-fyi/flint/commit/59f3977a45d6029f7f062fc667cbdfa4e6f56170), [`bdbebdd`](https://github.com/flint-fyi/flint/commit/bdbebdde99626102dc2d72714137489f7fd2c593), [`e051faa`](https://github.com/flint-fyi/flint/commit/e051faac3a7b8733d9274993c1b0db2e0ca466f1), [`59f3977`](https://github.com/flint-fyi/flint/commit/59f3977a45d6029f7f062fc667cbdfa4e6f56170), [`dfe6304`](https://github.com/flint-fyi/flint/commit/dfe6304abab5a9dc151ad383b8f182cc1c2e55e3), [`81f34c7`](https://github.com/flint-fyi/flint/commit/81f34c7f048b6b7b379c36eacc957b328099e09e)]:
  - @flint.fyi/core@0.32.0
  - @flint.fyi/utils@0.18.0

## 0.22.0

### Minor Changes

- [#4120](https://github.com/flint-fyi/flint/pull/4120) [`51470d5`](https://github.com/flint-fyi/flint/commit/51470d59f103fd2c16dcd82674a7a03e0806ab6c) - Types visitor dispatch by each language's node map, so `runFileVisitorSubscriptions` only runs subscriptions on the node whose `type` matches their key.

### Patch Changes

- [#4215](https://github.com/flint-fyi/flint/pull/4215) [`190bf4d`](https://github.com/flint-fyi/flint/commit/190bf4de2919977bc8b35521ff5163ee358b17ed) - Language file factories provide `runFileVisitors`, `getFileCacheImpacts`, and `getLanguageReports` on each file they create, instead of on the language definition.

- [#4082](https://github.com/flint-fyi/flint/pull/4082) [`dcc0412`](https://github.com/flint-fyi/flint/commit/dcc041275f233317d3b37cc98f2b77f4eda102e5) - Re-lints files that import a module when a module file's `declare module "name" {}` declaration of it changes.

- [#4160](https://github.com/flint-fyi/flint/pull/4160) [`d68aa29`](https://github.com/flint-fyi/flint/commit/d68aa29753d211c8ebcb7f15eab38d0f5b58c097) - Recognize declarations from `@types/node` and `undici-types` in `declarationIncludesGlobal`.

- [#4083](https://github.com/flint-fyi/flint/pull/4083) [`2f885e7`](https://github.com/flint-fyi/flint/commit/2f885e7aa7fc8575638fd89a46afd7540eb7bbc2) - Count imports of workspace packages linked through node_modules as file dependencies, so changes to them invalidate cached results.
- Updated dependencies [[`51470d5`](https://github.com/flint-fyi/flint/commit/51470d59f103fd2c16dcd82674a7a03e0806ab6c), [`190bf4d`](https://github.com/flint-fyi/flint/commit/190bf4de2919977bc8b35521ff5163ee358b17ed), [`549da5c`](https://github.com/flint-fyi/flint/commit/549da5cd4e91b22508e81e5ff8a027cd0a547822), [`8761c23`](https://github.com/flint-fyi/flint/commit/8761c23920c71f336fd576db5fa11fe2710c1907), [`b93894e`](https://github.com/flint-fyi/flint/commit/b93894e05e185503c4e6607f7b81eeb1051336f1), [`26a1ad8`](https://github.com/flint-fyi/flint/commit/26a1ad87cf99fa0f1620c8b6d370199199a9cae4), [`2313ceb`](https://github.com/flint-fyi/flint/commit/2313cebc50f2732d3a7c5b3bb2d6959410ce2221)]:
  - @flint.fyi/core@0.31.0

## 0.21.4

### Patch Changes

- [#3972](https://github.com/flint-fyi/flint/pull/3972) [`3f80530`](https://github.com/flint-fyi/flint/commit/3f80530a4823d3c82f540e9c7e7f735232f983b1) - Records cache dependencies as absolute paths.

## 0.21.3

### Patch Changes

- Updated dependencies [[`3374e11`](https://github.com/flint-fyi/flint/commit/3374e115105d2ca9f9cbad33cd3af9b93b1d0929)]:
  - @flint.fyi/core@0.30.0

## 0.21.2

### Patch Changes

- [#3475](https://github.com/flint-fyi/flint/pull/3475) [`59363bf`](https://github.com/flint-fyi/flint/commit/59363bf3d0d4d14e42ab67905144ff5613e0b2a5) - Preserve global cache invalidation across cache-hit runs so changing a global declaration re-lints unrelated files.
  Rename the language cache-impact flag from `invalidatesCache` to `isGlobalDependency`.
- Updated dependencies [[`3ff15cf`](https://github.com/flint-fyi/flint/commit/3ff15cf29201a838766dd14164b19909d9921589), [`59363bf`](https://github.com/flint-fyi/flint/commit/59363bf3d0d4d14e42ab67905144ff5613e0b2a5), [`f5032e7`](https://github.com/flint-fyi/flint/commit/f5032e72ee57e42bd30561a5ba08bc674b89b001), [`a13eac8`](https://github.com/flint-fyi/flint/commit/a13eac87040f4034baf58f58cba7724e870c81d9), [`6c67694`](https://github.com/flint-fyi/flint/commit/6c6769446362489d64d4351b7428bed783f79dab)]:
  - @flint.fyi/utils@0.17.0
  - @flint.fyi/core@0.29.0

## 0.21.1

### Patch Changes

- [#3470](https://github.com/flint-fyi/flint/pull/3470) [`ac7c65d`](https://github.com/flint-fyi/flint/commit/ac7c65d0ca4500a7b38fb4fe0dbda600d99d0c39) - Use the host's current directory instead of `process.cwd()` for language report locations and file paths.

- [#3533](https://github.com/flint-fyi/flint/pull/3533) [`663916f`](https://github.com/flint-fyi/flint/commit/663916fb3753c8157848fb0894c22cc2655bcf4f) - Export the package's `package.json`.
- Updated dependencies [[`ac7c65d`](https://github.com/flint-fyi/flint/commit/ac7c65d0ca4500a7b38fb4fe0dbda600d99d0c39), [`12ad54b`](https://github.com/flint-fyi/flint/commit/12ad54bb504f1c54d215f9b6041fe8a79c263faf), [`c049ab9`](https://github.com/flint-fyi/flint/commit/c049ab9a74c48b2a3c75c2aac26ca33b99a3d6a3), [`663916f`](https://github.com/flint-fyi/flint/commit/663916fb3753c8157848fb0894c22cc2655bcf4f), [`2df6b52`](https://github.com/flint-fyi/flint/commit/2df6b526d4d503e1f2649a092486c7d540d8adda), [`b492077`](https://github.com/flint-fyi/flint/commit/b49207771a419030c8564a90a468f8f82841f9db)]:
  - @flint.fyi/core@0.28.0

## 0.21.0

### Minor Changes

- [#3366](https://github.com/flint-fyi/flint/pull/3366) [`9372aeb`](https://github.com/flint-fyi/flint/commit/9372aeb77826b628a7d6d6013786bcbb85fd5a4b) - Raised the minimum supported TypeScript version to 6.0.3, removing remaining TypeScript 5 support.

### Patch Changes

- Updated dependencies [[`6a34cee`](https://github.com/flint-fyi/flint/commit/6a34cee256df6c575793bd9ab8b094ed06e0efe4), [`a32109c`](https://github.com/flint-fyi/flint/commit/a32109c1ef55226efd1c05b853a9651c4d4ece6b), [`b071991`](https://github.com/flint-fyi/flint/commit/b0719910c991f7b4b986062ccb182d31722c9fe2), [`fb6ceba`](https://github.com/flint-fyi/flint/commit/fb6ceba45d56c32294e27afff078736ac8e12e07), [`8950424`](https://github.com/flint-fyi/flint/commit/8950424bd54371e56344eff50f752aba1e5752a3), [`07f1ca7`](https://github.com/flint-fyi/flint/commit/07f1ca70461eff08d4bd096ca5d14f2f82dffc68), [`f02543b`](https://github.com/flint-fyi/flint/commit/f02543b8a418ae793b1b0ead1542db899486e7aa)]:
  - @flint.fyi/core@0.27.0

## 0.20.1

### Patch Changes

- [#3346](https://github.com/flint-fyi/flint/pull/3346) [`b8027ad`](https://github.com/flint-fyi/flint/commit/b8027ad53c6ca60a7a3df0697bbca85b07b43912) - The TypeScript dependency tracker now respects re-exports.
- Updated dependencies [[`7d6522c`](https://github.com/flint-fyi/flint/commit/7d6522cf53a5c7f9cf7823cf255e1cbdfef511a3), [`5b63f69`](https://github.com/flint-fyi/flint/commit/5b63f6901ff0d6cfabe4dbf61cb3f0333dc94602)]:
  - @flint.fyi/core@0.26.0

## 0.20.0

### Minor Changes

- [#3168](https://github.com/flint-fyi/flint/pull/3168) [`5d98e15`](https://github.com/flint-fyi/flint/commit/5d98e15aa3aefbd3eaf6df6b4b9ead019a7d1c34) - Drop support for node versions <26.1.0.

### Patch Changes

- [#3144](https://github.com/flint-fyi/flint/pull/3144) [`3f8e15d`](https://github.com/flint-fyi/flint/commit/3f8e15d092d0177bcbf0de75718a075bf5fb4c21) - Exported `StaticString` and `StringRawNoSubstitution` types.

- Updated dependencies [[`5d98e15`](https://github.com/flint-fyi/flint/commit/5d98e15aa3aefbd3eaf6df6b4b9ead019a7d1c34)]:
  - @flint.fyi/utils@0.16.0
  - @flint.fyi/core@0.25.0

## 0.19.0

### Minor Changes

- [#3118](https://github.com/flint-fyi/flint/pull/3118) [`c737600`](https://github.com/flint-fyi/flint/commit/c7376006022dc527a18e5ab433b81fb9687bdf20) - Begin bundling all package entry points.

### Patch Changes

- Updated dependencies [[`c737600`](https://github.com/flint-fyi/flint/commit/c7376006022dc527a18e5ab433b81fb9687bdf20)]:
  - @flint.fyi/utils@0.15.0
  - @flint.fyi/core@0.24.0

## 0.18.4

### Patch Changes

- [#2917](https://github.com/flint-fyi/flint/pull/2917) [`87e9ad4`](https://github.com/flint-fyi/flint/commit/87e9ad4da64ac3cb48296a2361a86e815b1f06f5) - Tag each `ScopeVariable` with its definition kind via `defs` (variable, parameter, catch, function, class, import).

## 0.18.3

### Patch Changes

- [#2828](https://github.com/flint-fyi/flint/pull/2828) [`ca4d017`](https://github.com/flint-fyi/flint/commit/ca4d017c5faecfe86199c2a08f26ed795f037cb7) - Add a TypeScript scope manager API for resolving declarations and references.

- [#2856](https://github.com/flint-fyi/flint/pull/2856) [`5ee9a84`](https://github.com/flint-fyi/flint/commit/5ee9a8413b7a47cad3569a7df185f6e5e198908f) - Add structured source metadata to language reports.

- [#2916](https://github.com/flint-fyi/flint/pull/2916) [`e27a8cd`](https://github.com/flint-fyi/flint/commit/e27a8cd3286587e5ed48843f808c7f39095d41dd) - Add `ScopeManager.getScope(node)` to resolve the innermost scope containing a node.

- Updated dependencies [[`5ee9a84`](https://github.com/flint-fyi/flint/commit/5ee9a8413b7a47cad3569a7df185f6e5e198908f)]:
  - @flint.fyi/core@0.23.0

## 0.18.2

### Patch Changes

- Updated dependencies [61076ad]
  - @flint.fyi/core@0.22.0

## 0.18.1

### Patch Changes

- fe112e0: Support `disable-next-line` directives targeting the next code line, skipping intervening comments.

## 0.18.0

### Minor Changes

- 57fa268: Add optional character range to language reports.
- cb7e8a8: Change "diagnostics" nomenclature to "language reports".
  All external references to the term diagnostic or diagnostics are now using the term language report instead.

### Patch Changes

- 0702aa2: Introduce Volar.js meta-language.
- Updated dependencies [4fc0eef]
- Updated dependencies [57fa268]
- Updated dependencies [dde886f]
- Updated dependencies [1539f14]
- Updated dependencies [0702aa2]
- Updated dependencies [cb7e8a8]
- Updated dependencies [d3f5d17]
  - @flint.fyi/core@0.21.0

## 0.17.0

### Minor Changes

- e257ec4: Use `LinterHost` for linting.

### Patch Changes

- b3a637a: Add `:exit` listeners to JSON, Markdown, and TypeScript.
- db34436: Unify language file factory methods using `LinterHost`.
- Updated dependencies [4c99c11]
- Updated dependencies [b3a637a]
- Updated dependencies [e257ec4]
- Updated dependencies [d612d50]
- Updated dependencies [4b32a64]
- Updated dependencies [fe76156]
- Updated dependencies [db34436]
- Updated dependencies [f2f2c8b]
- Updated dependencies [442a3f4]
- Updated dependencies [5c64fbb]
- Updated dependencies [3eaea9e]
- Updated dependencies [267fe8d]
- Updated dependencies [011fbf2]
  - @flint.fyi/core@0.20.0

## 0.16.0

### Minor Changes

- 3353692: feat: split languages into dedicated packages

### Patch Changes

- Updated dependencies [6a5e553]
- Updated dependencies [2fb9715]
- Updated dependencies [3353692]
- Updated dependencies [3561386]
  - @flint.fyi/core@0.19.0
