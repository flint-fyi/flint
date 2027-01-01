# @flint.fyi/volar-language

## 0.5.1

### Patch Changes

- Updated dependencies [[`dd52989`](https://github.com/flint-fyi/flint/commit/dd52989c388d978a94cb1e715fee5881546801db), [`383c1d7`](https://github.com/flint-fyi/flint/commit/383c1d73f237196b28763743a6e44397c2ad3f66), [`a906a59`](https://github.com/flint-fyi/flint/commit/a906a59f8830674d4f7816d603355d155e28b934), [`9d82cf3`](https://github.com/flint-fyi/flint/commit/9d82cf37d0df7410455a24e4f9eb7350616446e7), [`5d6ec45`](https://github.com/flint-fyi/flint/commit/5d6ec457dcff19b02a930b18fbf61812c0094527)]:
  - @flint.fyi/core@0.33.0

## 0.5.0

### Minor Changes

- [#4178](https://github.com/flint-fyi/flint/pull/4178) [`4ef34fb`](https://github.com/flint-fyi/flint/commit/4ef34fb01f31c751eaa0f0e6092e5b0388fd44ed) - Require a `kind` on language reports that marks whether each one comes from parsing (`"syntax"`) or later analysis (`"semantic"`).

### Patch Changes

- [#4141](https://github.com/flint-fyi/flint/pull/4141) [`9c0e756`](https://github.com/flint-fyi/flint/commit/9c0e756d4e77a1841fce18b0f0077278fa9d5b96) - Removes `AnyLanguage`, `AnyLanguageFile`, and `AnyLanguageFileFactory`: each rule's `setup` returns an `addFileVisitors` bound to its language's node and service types, so the runner never handles erased types.
  `LanguageFile` no longer exposes `services`, which only its language and that language's rules can read, and `Language.extendServices` creates views for rules that use services only some files provide.

  Language authors also see these type changes:

  - `LanguageFile.runFileVisitors` takes no arguments, because each rule adds its visitors to a file through `addFileVisitors`.
  - `FileVisitorSubscription` is a `(node) => void` function instead of `{ services, visitor }`.
  - `FileVisitors` is an object of `(node) => void` functions keyed by node name instead of `{ services, visitors }`.
  - `GroupedFileVisitors`, `LanguageFile`, `LanguageFileBase`, `LanguageFileFactory`, and `SubscriptionsByName` no longer take a services type parameter.

- [#4256](https://github.com/flint-fyi/flint/pull/4256) [`a820cf6`](https://github.com/flint-fyi/flint/commit/a820cf64c391273ebbcf24ba86084c4376112988) - Keep file locations and code frames out of language report text, so editors show only the message, and have CLI presenters format each language report's location and code frame from its file path and range.

- [#4015](https://github.com/flint-fyi/flint/pull/4015) [`a7afd76`](https://github.com/flint-fyi/flint/commit/a7afd76757476f4155f9b3c085d14c611ab6a5a5) - Reuses Volar.js's proxied `createProgram` across program creations, so rebuilding a program regenerates virtual code only for the Volar.js-based files whose text changed.

- [#4014](https://github.com/flint-fyi/flint/pull/4014) [`94b0bc1`](https://github.com/flint-fyi/flint/commit/94b0bc175c75c3f7543a3021b006731d23d0b69c) - Reports each Volar.js-based file to TypeScript with its generated code's script kind, such as TSX for `.astro` files, so rebuilding a program after one of their imports changes no longer fails with `Script kind should match provided ScriptKind`.
- Updated dependencies [[`0296522`](https://github.com/flint-fyi/flint/commit/0296522105ea64956eb5165f3d3d963f2f649967), [`9152680`](https://github.com/flint-fyi/flint/commit/9152680f02480173726484a7353234d824ce6955), [`496e0c3`](https://github.com/flint-fyi/flint/commit/496e0c3c403603716f1926a35b1f42be2b60143b), [`9c0e756`](https://github.com/flint-fyi/flint/commit/9c0e756d4e77a1841fce18b0f0077278fa9d5b96), [`4ef34fb`](https://github.com/flint-fyi/flint/commit/4ef34fb01f31c751eaa0f0e6092e5b0388fd44ed), [`a820cf6`](https://github.com/flint-fyi/flint/commit/a820cf64c391273ebbcf24ba86084c4376112988), [`59f3977`](https://github.com/flint-fyi/flint/commit/59f3977a45d6029f7f062fc667cbdfa4e6f56170), [`59f3977`](https://github.com/flint-fyi/flint/commit/59f3977a45d6029f7f062fc667cbdfa4e6f56170), [`23843e6`](https://github.com/flint-fyi/flint/commit/23843e6c9261601e9485ff9c4acd045838ad0434), [`bdbebdd`](https://github.com/flint-fyi/flint/commit/bdbebdde99626102dc2d72714137489f7fd2c593), [`e051faa`](https://github.com/flint-fyi/flint/commit/e051faac3a7b8733d9274993c1b0db2e0ca466f1), [`59f3977`](https://github.com/flint-fyi/flint/commit/59f3977a45d6029f7f062fc667cbdfa4e6f56170), [`dfe6304`](https://github.com/flint-fyi/flint/commit/dfe6304abab5a9dc151ad383b8f182cc1c2e55e3), [`81f34c7`](https://github.com/flint-fyi/flint/commit/81f34c7f048b6b7b379c36eacc957b328099e09e)]:
  - @flint.fyi/core@0.32.0
  - @flint.fyi/typescript-language@0.23.0
  - @flint.fyi/utils@0.18.0

## 0.4.5

### Patch Changes

- [#4120](https://github.com/flint-fyi/flint/pull/4120) [`51470d5`](https://github.com/flint-fyi/flint/commit/51470d59f103fd2c16dcd82674a7a03e0806ab6c) - Types visitor dispatch by each language's node map, so `runFileVisitorSubscriptions` only runs subscriptions on the node whose `type` matches their key.

- [#4215](https://github.com/flint-fyi/flint/pull/4215) [`190bf4d`](https://github.com/flint-fyi/flint/commit/190bf4de2919977bc8b35521ff5163ee358b17ed) - Language file factories provide `runFileVisitors`, `getFileCacheImpacts`, and `getLanguageReports` on each file they create, instead of on the language definition.
- Updated dependencies [[`51470d5`](https://github.com/flint-fyi/flint/commit/51470d59f103fd2c16dcd82674a7a03e0806ab6c), [`190bf4d`](https://github.com/flint-fyi/flint/commit/190bf4de2919977bc8b35521ff5163ee358b17ed), [`549da5c`](https://github.com/flint-fyi/flint/commit/549da5cd4e91b22508e81e5ff8a027cd0a547822), [`8761c23`](https://github.com/flint-fyi/flint/commit/8761c23920c71f336fd576db5fa11fe2710c1907), [`b93894e`](https://github.com/flint-fyi/flint/commit/b93894e05e185503c4e6607f7b81eeb1051336f1), [`26a1ad8`](https://github.com/flint-fyi/flint/commit/26a1ad87cf99fa0f1620c8b6d370199199a9cae4), [`dcc0412`](https://github.com/flint-fyi/flint/commit/dcc041275f233317d3b37cc98f2b77f4eda102e5), [`d68aa29`](https://github.com/flint-fyi/flint/commit/d68aa29753d211c8ebcb7f15eab38d0f5b58c097), [`2f885e7`](https://github.com/flint-fyi/flint/commit/2f885e7aa7fc8575638fd89a46afd7540eb7bbc2), [`2313ceb`](https://github.com/flint-fyi/flint/commit/2313cebc50f2732d3a7c5b3bb2d6959410ce2221)]:
  - @flint.fyi/core@0.31.0
  - @flint.fyi/typescript-language@0.22.0

## 0.4.4

### Patch Changes

- [#3673](https://github.com/flint-fyi/flint/pull/3673) [`70245a4`](https://github.com/flint-fyi/flint/commit/70245a4dd349ded7cd5ac38af02cdcd5802f4f3b) - Preserve Vue diagnostics on generated `__VLS_unwrap` calls without relaxing source mapping for fixes or suggestions.

## 0.4.3

### Patch Changes

- Updated dependencies [[`3374e11`](https://github.com/flint-fyi/flint/commit/3374e115105d2ca9f9cbad33cd3af9b93b1d0929)]:
  - @flint.fyi/core@0.30.0

## 0.4.2

### Patch Changes

- Updated dependencies [[`3ff15cf`](https://github.com/flint-fyi/flint/commit/3ff15cf29201a838766dd14164b19909d9921589), [`59363bf`](https://github.com/flint-fyi/flint/commit/59363bf3d0d4d14e42ab67905144ff5613e0b2a5), [`f5032e7`](https://github.com/flint-fyi/flint/commit/f5032e72ee57e42bd30561a5ba08bc674b89b001), [`a13eac8`](https://github.com/flint-fyi/flint/commit/a13eac87040f4034baf58f58cba7724e870c81d9), [`6c67694`](https://github.com/flint-fyi/flint/commit/6c6769446362489d64d4351b7428bed783f79dab)]:
  - @flint.fyi/utils@0.17.0
  - @flint.fyi/core@0.29.0

## 0.4.1

### Patch Changes

- [#3470](https://github.com/flint-fyi/flint/pull/3470) [`ac7c65d`](https://github.com/flint-fyi/flint/commit/ac7c65d0ca4500a7b38fb4fe0dbda600d99d0c39) - Use the host's current directory instead of `process.cwd()` for language report locations and file paths.

- [#3533](https://github.com/flint-fyi/flint/pull/3533) [`663916f`](https://github.com/flint-fyi/flint/commit/663916fb3753c8157848fb0894c22cc2655bcf4f) - Export the package's `package.json`.
- Updated dependencies [[`ac7c65d`](https://github.com/flint-fyi/flint/commit/ac7c65d0ca4500a7b38fb4fe0dbda600d99d0c39), [`12ad54b`](https://github.com/flint-fyi/flint/commit/12ad54bb504f1c54d215f9b6041fe8a79c263faf), [`c049ab9`](https://github.com/flint-fyi/flint/commit/c049ab9a74c48b2a3c75c2aac26ca33b99a3d6a3), [`663916f`](https://github.com/flint-fyi/flint/commit/663916fb3753c8157848fb0894c22cc2655bcf4f), [`2df6b52`](https://github.com/flint-fyi/flint/commit/2df6b526d4d503e1f2649a092486c7d540d8adda), [`b492077`](https://github.com/flint-fyi/flint/commit/b49207771a419030c8564a90a468f8f82841f9db)]:
  - @flint.fyi/core@0.28.0

## 0.4.0

### Minor Changes

- [#3366](https://github.com/flint-fyi/flint/pull/3366) [`9372aeb`](https://github.com/flint-fyi/flint/commit/9372aeb77826b628a7d6d6013786bcbb85fd5a4b) - Raised the minimum supported TypeScript version to 6.0.3, removing remaining TypeScript 5 support.

### Patch Changes

- Updated dependencies [[`9372aeb`](https://github.com/flint-fyi/flint/commit/9372aeb77826b628a7d6d6013786bcbb85fd5a4b), [`6a34cee`](https://github.com/flint-fyi/flint/commit/6a34cee256df6c575793bd9ab8b094ed06e0efe4), [`a32109c`](https://github.com/flint-fyi/flint/commit/a32109c1ef55226efd1c05b853a9651c4d4ece6b), [`b071991`](https://github.com/flint-fyi/flint/commit/b0719910c991f7b4b986062ccb182d31722c9fe2), [`fb6ceba`](https://github.com/flint-fyi/flint/commit/fb6ceba45d56c32294e27afff078736ac8e12e07), [`8950424`](https://github.com/flint-fyi/flint/commit/8950424bd54371e56344eff50f752aba1e5752a3), [`07f1ca7`](https://github.com/flint-fyi/flint/commit/07f1ca70461eff08d4bd096ca5d14f2f82dffc68), [`f02543b`](https://github.com/flint-fyi/flint/commit/f02543b8a418ae793b1b0ead1542db899486e7aa)]:
  - @flint.fyi/ts-patch@0.17.0
  - @flint.fyi/typescript-language@0.21.0
  - @flint.fyi/core@0.27.0

## 0.3.1

### Patch Changes

- Updated dependencies [[`7d6522c`](https://github.com/flint-fyi/flint/commit/7d6522cf53a5c7f9cf7823cf255e1cbdfef511a3), [`5b63f69`](https://github.com/flint-fyi/flint/commit/5b63f6901ff0d6cfabe4dbf61cb3f0333dc94602)]:
  - @flint.fyi/core@0.26.0

## 0.3.0

### Minor Changes

- [#3168](https://github.com/flint-fyi/flint/pull/3168) [`5d98e15`](https://github.com/flint-fyi/flint/commit/5d98e15aa3aefbd3eaf6df6b4b9ead019a7d1c34) - Drop support for node versions <26.1.0.

### Patch Changes

- [#3142](https://github.com/flint-fyi/flint/pull/3142) [`d9e9c91`](https://github.com/flint-fyi/flint/commit/d9e9c91523d2b2601fd615a7305c9edc7e7cf4f8) - Added `VolarLanguage` type, the return type for `createVolarBasedLanguage`.

- Updated dependencies [[`5d98e15`](https://github.com/flint-fyi/flint/commit/5d98e15aa3aefbd3eaf6df6b4b9ead019a7d1c34), [`3f8e15d`](https://github.com/flint-fyi/flint/commit/3f8e15d092d0177bcbf0de75718a075bf5fb4c21)]:
  - @flint.fyi/typescript-language@0.20.0
  - @flint.fyi/ts-patch@0.16.0
  - @flint.fyi/utils@0.16.0
  - @flint.fyi/core@0.25.0

## 0.2.0

### Minor Changes

- [#3118](https://github.com/flint-fyi/flint/pull/3118) [`c737600`](https://github.com/flint-fyi/flint/commit/c7376006022dc527a18e5ab433b81fb9687bdf20) - Begin bundling all package entry points.

### Patch Changes

- Updated dependencies [[`c737600`](https://github.com/flint-fyi/flint/commit/c7376006022dc527a18e5ab433b81fb9687bdf20)]:
  - @flint.fyi/typescript-language@0.19.0
  - @flint.fyi/ts-patch@0.15.0
  - @flint.fyi/utils@0.15.0
  - @flint.fyi/core@0.24.0

## 0.1.4

### Patch Changes

- Updated dependencies [[`1f71b3e`](https://github.com/flint-fyi/flint/commit/1f71b3ef2d31dbe39ff8c967887801912fb28573)]:
  - @flint.fyi/ts-patch@0.14.0

## 0.1.3

### Patch Changes

- [#3035](https://github.com/flint-fyi/flint/pull/3035) [`70e5d9c`](https://github.com/flint-fyi/flint/commit/70e5d9cf7e747d001ae17ddcb0dd56a1d671795a) - Fire `SourceFile:exit` visitors when linting Volar-backed files (Vue, Svelte, Astro).

## 0.1.2

### Patch Changes

- Updated dependencies [[`5ee9a84`](https://github.com/flint-fyi/flint/commit/5ee9a8413b7a47cad3569a7df185f6e5e198908f)]:
  - @flint.fyi/core@0.23.0

## 0.1.1

### Patch Changes

- Updated dependencies [61076ad]
  - @flint.fyi/core@0.22.0

## 0.1.0

### Minor Changes

- 0702aa2: Introduce Volar.js meta-language.

### Patch Changes

- Updated dependencies [4fc0eef]
- Updated dependencies [57fa268]
- Updated dependencies [dde886f]
- Updated dependencies [1539f14]
- Updated dependencies [0702aa2]
- Updated dependencies [cb7e8a8]
- Updated dependencies [d3f5d17]
  - @flint.fyi/core@0.21.0
  - @flint.fyi/typescript-language@0.18.0
