# @flint/rule-tester

## 0.23.1

### Patch Changes

- Updated dependencies [[`dd52989`](https://github.com/flint-fyi/flint/commit/dd52989c388d978a94cb1e715fee5881546801db), [`383c1d7`](https://github.com/flint-fyi/flint/commit/383c1d73f237196b28763743a6e44397c2ad3f66), [`a906a59`](https://github.com/flint-fyi/flint/commit/a906a59f8830674d4f7816d603355d155e28b934), [`9d82cf3`](https://github.com/flint-fyi/flint/commit/9d82cf37d0df7410455a24e4f9eb7350616446e7), [`5d6ec45`](https://github.com/flint-fyi/flint/commit/5d6ec457dcff19b02a930b18fbf61812c0094527)]:
  - @flint.fyi/core@0.33.0

## 0.23.0

### Minor Changes

- [#4255](https://github.com/flint-fyi/flint/pull/4255) [`bb5c2e5`](https://github.com/flint-fyi/flint/commit/bb5c2e5bbce20b688de03252d95e2ff78fa45237) - Remove the `assertNoLanguageReports` option from `RuleTester`, so test cases whose code produces language reports always fail.

### Patch Changes

- [#4238](https://github.com/flint-fyi/flint/pull/4238) [`0296522`](https://github.com/flint-fyi/flint/commit/0296522105ea64956eb5165f3d3d963f2f649967) - Apply each report's fix as a whole or not at all, so overlapping fixes no longer leave half-applied edits.

- [#4141](https://github.com/flint-fyi/flint/pull/4141) [`9c0e756`](https://github.com/flint-fyi/flint/commit/9c0e756d4e77a1841fce18b0f0077278fa9d5b96) - Removes `AnyLanguage`, `AnyLanguageFile`, and `AnyLanguageFileFactory`: each rule's `setup` returns an `addFileVisitors` bound to its language's node and service types, so the runner never handles erased types.
  `LanguageFile` no longer exposes `services`, which only its language and that language's rules can read, and `Language.extendServices` creates views for rules that use services only some files provide.

  Language authors also see these type changes:

  - `LanguageFile.runFileVisitors` takes no arguments, because each rule adds its visitors to a file through `addFileVisitors`.
  - `FileVisitorSubscription` is a `(node) => void` function instead of `{ services, visitor }`.
  - `FileVisitors` is an object of `(node) => void` functions keyed by node name instead of `{ services, visitors }`.
  - `GroupedFileVisitors`, `LanguageFile`, `LanguageFileBase`, `LanguageFileFactory`, and `SubscriptionsByName` no longer take a services type parameter.

- Updated dependencies [[`0296522`](https://github.com/flint-fyi/flint/commit/0296522105ea64956eb5165f3d3d963f2f649967), [`9152680`](https://github.com/flint-fyi/flint/commit/9152680f02480173726484a7353234d824ce6955), [`496e0c3`](https://github.com/flint-fyi/flint/commit/496e0c3c403603716f1926a35b1f42be2b60143b), [`9c0e756`](https://github.com/flint-fyi/flint/commit/9c0e756d4e77a1841fce18b0f0077278fa9d5b96), [`4ef34fb`](https://github.com/flint-fyi/flint/commit/4ef34fb01f31c751eaa0f0e6092e5b0388fd44ed), [`a820cf6`](https://github.com/flint-fyi/flint/commit/a820cf64c391273ebbcf24ba86084c4376112988), [`59f3977`](https://github.com/flint-fyi/flint/commit/59f3977a45d6029f7f062fc667cbdfa4e6f56170), [`59f3977`](https://github.com/flint-fyi/flint/commit/59f3977a45d6029f7f062fc667cbdfa4e6f56170), [`bdbebdd`](https://github.com/flint-fyi/flint/commit/bdbebdde99626102dc2d72714137489f7fd2c593), [`e051faa`](https://github.com/flint-fyi/flint/commit/e051faac3a7b8733d9274993c1b0db2e0ca466f1), [`59f3977`](https://github.com/flint-fyi/flint/commit/59f3977a45d6029f7f062fc667cbdfa4e6f56170), [`dfe6304`](https://github.com/flint-fyi/flint/commit/dfe6304abab5a9dc151ad383b8f182cc1c2e55e3), [`81f34c7`](https://github.com/flint-fyi/flint/commit/81f34c7f048b6b7b379c36eacc957b328099e09e)]:
  - @flint.fyi/core@0.32.0
  - @flint.fyi/utils@0.18.0

## 0.22.0

### Minor Changes

- [#4235](https://github.com/flint-fyi/flint/pull/4235) [`b707aff`](https://github.com/flint-fyi/flint/commit/b707affe94ee7caa9679a3f9482776d4e9d658ee) - Apply fixes over multiple passes in `RuleTester`, and accept an `output` array that lists the output of each pass.
  A string `output` now fails when fixing takes more than one pass.

### Patch Changes

- [#4126](https://github.com/flint-fyi/flint/pull/4126) [`26a1ad8`](https://github.com/flint-fyi/flint/commit/26a1ad87cf99fa0f1620c8b6d370199199a9cae4) - Moves `runFileVisitors`, `getFileCacheImpacts`, and `getLanguageReports` from `Language` onto each `LanguageFile` its language creates, so a language's members only ever receive files it created.
  `RuleCreator.createRule` infers its node and service types from the language, replacing the removed `GetLanguageAstNodesByName` and `GetLanguageFileServices` types.
- Updated dependencies [[`51470d5`](https://github.com/flint-fyi/flint/commit/51470d59f103fd2c16dcd82674a7a03e0806ab6c), [`190bf4d`](https://github.com/flint-fyi/flint/commit/190bf4de2919977bc8b35521ff5163ee358b17ed), [`549da5c`](https://github.com/flint-fyi/flint/commit/549da5cd4e91b22508e81e5ff8a027cd0a547822), [`8761c23`](https://github.com/flint-fyi/flint/commit/8761c23920c71f336fd576db5fa11fe2710c1907), [`b93894e`](https://github.com/flint-fyi/flint/commit/b93894e05e185503c4e6607f7b81eeb1051336f1), [`26a1ad8`](https://github.com/flint-fyi/flint/commit/26a1ad87cf99fa0f1620c8b6d370199199a9cae4), [`2313ceb`](https://github.com/flint-fyi/flint/commit/2313cebc50f2732d3a7c5b3bb2d6959410ce2221)]:
  - @flint.fyi/core@0.31.0

## 0.21.2

### Patch Changes

- [#4062](https://github.com/flint-fyi/flint/pull/4062) [`8b4eea0`](https://github.com/flint-fyi/flint/commit/8b4eea0aa4a3174596c622e1fb358e98ec94e55e) - Point test case failures at the `ruleTester.describe()` call in the test file.

## 0.21.1

### Patch Changes

- Updated dependencies [[`3374e11`](https://github.com/flint-fyi/flint/commit/3374e115105d2ca9f9cbad33cd3af9b93b1d0929)]:
  - @flint.fyi/core@0.30.0

## 0.21.0

### Minor Changes

- [#3563](https://github.com/flint-fyi/flint/pull/3563) [`6854867`](https://github.com/flint-fyi/flint/commit/68548673ce152e213ac1bf7082d3bf060a3e3d7a) - Use `/` as the working directory for in-memory tests instead of the process cwd.

- [#3530](https://github.com/flint-fyi/flint/pull/3530) [`de47eec`](https://github.com/flint-fyi/flint/commit/de47eecc9154d5b82b4e45489f9ddc0a49d55e46) - Resolve expected cross-file suggestion paths against the test host's current directory, so fixtures can use relative path literals.
  Rules must report absolute target paths; relative reported targets are no longer accepted.
  Target CSpell dictionary suggestions at the absolute configuration path used to read the dictionary.

### Patch Changes

- [#3526](https://github.com/flint-fyi/flint/pull/3526) [`f5032e7`](https://github.com/flint-fyi/flint/commit/f5032e72ee57e42bd30561a5ba08bc674b89b001) - Move `createDiskBackedLinterHost` and `isFileSystemCaseSensitive` to a new `@flint.fyi/core/node` entry point, so the main entry no longer imports Node.js built-ins.
  Invalid-config errors no longer print a `Received:` line.
- Updated dependencies [[`3ff15cf`](https://github.com/flint-fyi/flint/commit/3ff15cf29201a838766dd14164b19909d9921589), [`59363bf`](https://github.com/flint-fyi/flint/commit/59363bf3d0d4d14e42ab67905144ff5613e0b2a5), [`f5032e7`](https://github.com/flint-fyi/flint/commit/f5032e72ee57e42bd30561a5ba08bc674b89b001), [`a13eac8`](https://github.com/flint-fyi/flint/commit/a13eac87040f4034baf58f58cba7724e870c81d9), [`6c67694`](https://github.com/flint-fyi/flint/commit/6c6769446362489d64d4351b7428bed783f79dab)]:
  - @flint.fyi/utils@0.17.0
  - @flint.fyi/core@0.29.0

## 0.20.1

### Patch Changes

- [#3470](https://github.com/flint-fyi/flint/pull/3470) [`ac7c65d`](https://github.com/flint-fyi/flint/commit/ac7c65d0ca4500a7b38fb4fe0dbda600d99d0c39) - Use the host's current directory instead of `process.cwd()` for language report locations and file paths.

- [#3533](https://github.com/flint-fyi/flint/pull/3533) [`663916f`](https://github.com/flint-fyi/flint/commit/663916fb3753c8157848fb0894c22cc2655bcf4f) - Export the package's `package.json`.

- [#3525](https://github.com/flint-fyi/flint/pull/3525) [`b492077`](https://github.com/flint-fyi/flint/commit/b49207771a419030c8564a90a468f8f82841f9db) - Require the `caseSensitive` option for `createVFSLinterHost` when no `baseHost` is given.
- Updated dependencies [[`ac7c65d`](https://github.com/flint-fyi/flint/commit/ac7c65d0ca4500a7b38fb4fe0dbda600d99d0c39), [`12ad54b`](https://github.com/flint-fyi/flint/commit/12ad54bb504f1c54d215f9b6041fe8a79c263faf), [`c049ab9`](https://github.com/flint-fyi/flint/commit/c049ab9a74c48b2a3c75c2aac26ca33b99a3d6a3), [`663916f`](https://github.com/flint-fyi/flint/commit/663916fb3753c8157848fb0894c22cc2655bcf4f), [`2df6b52`](https://github.com/flint-fyi/flint/commit/2df6b526d4d503e1f2649a092486c7d540d8adda), [`b492077`](https://github.com/flint-fyi/flint/commit/b49207771a419030c8564a90a468f8f82841f9db)]:
  - @flint.fyi/core@0.28.0

## 0.20.0

### Minor Changes

- [#3405](https://github.com/flint-fyi/flint/pull/3405) [`2e2b815`](https://github.com/flint-fyi/flint/commit/2e2b8151c33b58462b13dfaacb1d1fa772901762) - Reject incomplete or mismatched cross-file suggestion expectations that were previously accepted.
  Each expected suggestion must match the corresponding reported suggestion in flattened report order, including its own-file or cross-file variant and exact target-path set.
  Update tests to list every reported target path, remove paths that the corresponding suggestion does not target, and keep each suggestion's expectations separate.
  Mixed own-file and cross-file suggestions are now supported in the same test case.

- [#3363](https://github.com/flint-fyi/flint/pull/3363) [`8a37984`](https://github.com/flint-fyi/flint/commit/8a379847d35915d5ac08b51169748fa5d6a7975e) - Reject test cases that repeat an earlier test case's code, fileName, files, and options.

### Patch Changes

- [#3135](https://github.com/flint-fyi/flint/pull/3135) [`fb6ceba`](https://github.com/flint-fyi/flint/commit/fb6ceba45d56c32294e27afff078736ac8e12e07) - Add `withRepositoryRoot` to compose a known repository root onto a host, and use it so disk-backed rule testers resolve `getRepositoryRoot()`.
- Updated dependencies [[`6a34cee`](https://github.com/flint-fyi/flint/commit/6a34cee256df6c575793bd9ab8b094ed06e0efe4), [`a32109c`](https://github.com/flint-fyi/flint/commit/a32109c1ef55226efd1c05b853a9651c4d4ece6b), [`b071991`](https://github.com/flint-fyi/flint/commit/b0719910c991f7b4b986062ccb182d31722c9fe2), [`fb6ceba`](https://github.com/flint-fyi/flint/commit/fb6ceba45d56c32294e27afff078736ac8e12e07), [`8950424`](https://github.com/flint-fyi/flint/commit/8950424bd54371e56344eff50f752aba1e5752a3), [`07f1ca7`](https://github.com/flint-fyi/flint/commit/07f1ca70461eff08d4bd096ca5d14f2f82dffc68), [`f02543b`](https://github.com/flint-fyi/flint/commit/f02543b8a418ae793b1b0ead1542db899486e7aa)]:
  - @flint.fyi/core@0.27.0

## 0.19.1

### Patch Changes

- Updated dependencies [[`7d6522c`](https://github.com/flint-fyi/flint/commit/7d6522cf53a5c7f9cf7823cf255e1cbdfef511a3), [`5b63f69`](https://github.com/flint-fyi/flint/commit/5b63f6901ff0d6cfabe4dbf61cb3f0333dc94602)]:
  - @flint.fyi/core@0.26.0

## 0.19.0

### Minor Changes

- [#2985](https://github.com/flint-fyi/flint/pull/2985) [`91bff9b`](https://github.com/flint-fyi/flint/commit/91bff9bec64b9770f3dc8df634b16f69401af4bf) - Collect TS semantic diagnostics in RuleTester tests.

## 0.18.0

### Minor Changes

- [#3168](https://github.com/flint-fyi/flint/pull/3168) [`5d98e15`](https://github.com/flint-fyi/flint/commit/5d98e15aa3aefbd3eaf6df6b4b9ead019a7d1c34) - Drop support for node versions <26.1.0.

### Patch Changes

- Updated dependencies [[`5d98e15`](https://github.com/flint-fyi/flint/commit/5d98e15aa3aefbd3eaf6df6b4b9ead019a7d1c34)]:
  - @flint.fyi/utils@0.16.0
  - @flint.fyi/core@0.25.0

## 0.17.0

### Minor Changes

- [#3118](https://github.com/flint-fyi/flint/pull/3118) [`c737600`](https://github.com/flint-fyi/flint/commit/c7376006022dc527a18e5ab433b81fb9687bdf20) - Begin bundling all package entry points.

### Patch Changes

- Updated dependencies [[`c737600`](https://github.com/flint-fyi/flint/commit/c7376006022dc527a18e5ab433b81fb9687bdf20)]:
  - @flint.fyi/utils@0.15.0
  - @flint.fyi/core@0.24.0

## 0.16.4

### Patch Changes

- Updated dependencies [[`5ee9a84`](https://github.com/flint-fyi/flint/commit/5ee9a8413b7a47cad3569a7df185f6e5e198908f)]:
  - @flint.fyi/core@0.23.0

## 0.16.3

### Patch Changes

- Updated dependencies [61076ad]
  - @flint.fyi/core@0.22.0

## 0.16.2

### Patch Changes

- e4a8233: Sort rule test reports by source position instead of report call order.

## 0.16.1

### Patch Changes

- 4fc0eef: Pass host to rules.
- 0702aa2: Introduce Volar.js meta-language.
- 7d93f37: Fixed handling for zero-width ~ lines.
- Updated dependencies [4fc0eef]
- Updated dependencies [57fa268]
- Updated dependencies [dde886f]
- Updated dependencies [1539f14]
- Updated dependencies [0702aa2]
- Updated dependencies [cb7e8a8]
- Updated dependencies [d3f5d17]
  - @flint.fyi/core@0.21.0

## 0.16.0

### Minor Changes

- e257ec4: Use `LinterHost` for linting.
- 7b164bd: Allow configuring virtual fixture files.

### Patch Changes

- db34436: Unify language file factory methods using `LinterHost`.
- 8e80246: Add optional `name` prop
- 7403874: Also validate output when testing rules.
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

## 0.15.2

### Patch Changes

- 2fb9715: feat(cli): dynamic data replacement in message
- Updated dependencies [6a5e553]
- Updated dependencies [2fb9715]
- Updated dependencies [3353692]
- Updated dependencies [3561386]
  - @flint.fyi/core@0.19.0

## 0.15.1

### Patch Changes

- 602c75c: chore: rework packaging with tsdown
- Updated dependencies [9a8ecc1]
- Updated dependencies [ff52cb1]
- Updated dependencies [602c75c]
  - @flint.fyi/utils@0.14.0
  - @flint.fyi/core@0.18.1

## 0.15.0

### Minor Changes

- f37f0d0: Added 'defaults.fileName' to rule tester

### Patch Changes

- d99170f: fix: add missing ("phantom") dependencies to package.jsons
- Updated dependencies [483ee56]
- Updated dependencies [d99170f]
- Updated dependencies [3617e4f]
- Updated dependencies [5e23e96]
- Updated dependencies [3117eaf]
  - @flint.fyi/core@0.17.0
  - @flint.fyi/utils@0.13.3

## 0.14.3

### Patch Changes

- 738fe36: fix: support multiline error ranges in RuleTester

## 0.14.2

### Patch Changes

- a3f9043: fix: respect \`only\` and \`skip\` options in valid RuleTester cases
- Updated dependencies [3d19082]
  - @flint.fyi/core@0.15.1

## 0.14.1

### Patch Changes

- b58d145: corrected logic and types for current-file suggestions

## 0.14.0

### Minor Changes

- 7d0d873: add // flint-\* comment directives

### Patch Changes

- Updated dependencies [b48f4a9]
- Updated dependencies [7d0d873]
- Updated dependencies [79f15da]
  - @flint.fyi/core@0.15.0

## 0.13.1

### Patch Changes

- 9909b48: add README.md
- Updated dependencies [9909b48]
  - @flint.fyi/core@0.13.1

## 0.13.0

### Minor Changes

- 72ed00b: feat: split into a monorepo

### Patch Changes

- Updated dependencies [72ed00b]
  - @flint/core@0.13.0
