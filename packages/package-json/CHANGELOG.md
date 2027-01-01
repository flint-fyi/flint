# @flint.fyi/package-json

## 0.22.1

### Patch Changes

- [#4376](https://github.com/flint-fyi/flint/pull/4376) [`ad7dc44`](https://github.com/flint-fyi/flint/commit/ad7dc4433f1268fbcb95ef14bdea3dc01fbfdcec) - Added the `scopedNames` rule, which enforces that package names use a preferred or allowed npm scope.
- Updated dependencies [[`dd52989`](https://github.com/flint-fyi/flint/commit/dd52989c388d978a94cb1e715fee5881546801db), [`383c1d7`](https://github.com/flint-fyi/flint/commit/383c1d73f237196b28763743a6e44397c2ad3f66), [`a906a59`](https://github.com/flint-fyi/flint/commit/a906a59f8830674d4f7816d603355d155e28b934), [`9d82cf3`](https://github.com/flint-fyi/flint/commit/9d82cf37d0df7410455a24e4f9eb7350616446e7), [`5d6ec45`](https://github.com/flint-fyi/flint/commit/5d6ec457dcff19b02a930b18fbf61812c0094527)]:
  - @flint.fyi/core@0.33.0

## 0.22.0

### Minor Changes

- [#4406](https://github.com/flint-fyi/flint/pull/4406) [`a6c11cb`](https://github.com/flint-fyi/flint/commit/a6c11cb00e505fd1ad09f469789113b565728aaa) - Added a `packageCollectionsOrder` rule, which enforces a consistent order for the entries of `package.json` collections such as `dependencies`, `keywords`, and `scripts`.

- [#4417](https://github.com/flint-fyi/flint/pull/4417) [`adeaec2`](https://github.com/flint-fyi/flint/commit/adeaec21f7a0eafad6ed3c1df067b9f31089b8ce) - Added a `packageJsonExportPresence` rule, which enforces that `exports` includes an entry for `./package.json`.

- [#4358](https://github.com/flint-fyi/flint/pull/4358) [`2f00bad`](https://github.com/flint-fyi/flint/commit/2f00bad259fd9721d05dffaa5471811f9c071bb6) - Default the `ignorePrivate` option to `true` for `bugsPresence`, `exportsPresence`, `filesPresence`, `homepagePresence`, `keywordsPresence`, `publishConfigPresence`, `repositoryPresence`, and `sideEffectsPresence`, matching eslint-plugin-package-json, so packages with `"private": true` no longer need publishing metadata.
  Set `ignorePrivate: false` to keep requiring these properties in private packages.

### Patch Changes

- Updated dependencies [[`0296522`](https://github.com/flint-fyi/flint/commit/0296522105ea64956eb5165f3d3d963f2f649967), [`9152680`](https://github.com/flint-fyi/flint/commit/9152680f02480173726484a7353234d824ce6955), [`496e0c3`](https://github.com/flint-fyi/flint/commit/496e0c3c403603716f1926a35b1f42be2b60143b), [`9c0e756`](https://github.com/flint-fyi/flint/commit/9c0e756d4e77a1841fce18b0f0077278fa9d5b96), [`4ef34fb`](https://github.com/flint-fyi/flint/commit/4ef34fb01f31c751eaa0f0e6092e5b0388fd44ed), [`a820cf6`](https://github.com/flint-fyi/flint/commit/a820cf64c391273ebbcf24ba86084c4376112988), [`59f3977`](https://github.com/flint-fyi/flint/commit/59f3977a45d6029f7f062fc667cbdfa4e6f56170), [`59f3977`](https://github.com/flint-fyi/flint/commit/59f3977a45d6029f7f062fc667cbdfa4e6f56170), [`bdbebdd`](https://github.com/flint-fyi/flint/commit/bdbebdde99626102dc2d72714137489f7fd2c593), [`e051faa`](https://github.com/flint-fyi/flint/commit/e051faac3a7b8733d9274993c1b0db2e0ca466f1), [`59f3977`](https://github.com/flint-fyi/flint/commit/59f3977a45d6029f7f062fc667cbdfa4e6f56170), [`dfe6304`](https://github.com/flint-fyi/flint/commit/dfe6304abab5a9dc151ad383b8f182cc1c2e55e3), [`81f34c7`](https://github.com/flint-fyi/flint/commit/81f34c7f048b6b7b379c36eacc957b328099e09e)]:
  - @flint.fyi/core@0.32.0
  - @flint.fyi/json-language@0.22.0
  - @flint.fyi/utils@0.18.0

## 0.21.7

### Patch Changes

- Updated dependencies [[`51470d5`](https://github.com/flint-fyi/flint/commit/51470d59f103fd2c16dcd82674a7a03e0806ab6c), [`190bf4d`](https://github.com/flint-fyi/flint/commit/190bf4de2919977bc8b35521ff5163ee358b17ed), [`549da5c`](https://github.com/flint-fyi/flint/commit/549da5cd4e91b22508e81e5ff8a027cd0a547822), [`8da838d`](https://github.com/flint-fyi/flint/commit/8da838dc421940c06593157ec52e266c12c82573), [`8761c23`](https://github.com/flint-fyi/flint/commit/8761c23920c71f336fd576db5fa11fe2710c1907), [`b93894e`](https://github.com/flint-fyi/flint/commit/b93894e05e185503c4e6607f7b81eeb1051336f1), [`26a1ad8`](https://github.com/flint-fyi/flint/commit/26a1ad87cf99fa0f1620c8b6d370199199a9cae4), [`2313ceb`](https://github.com/flint-fyi/flint/commit/2313cebc50f2732d3a7c5b3bb2d6959410ce2221)]:
  - @flint.fyi/core@0.31.0
  - @flint.fyi/json-language@0.21.0

## 0.21.6

### Patch Changes

- [#3975](https://github.com/flint-fyi/flint/pull/3975) [`9e29332`](https://github.com/flint-fyi/flint/commit/9e29332f846227b662bca0964310ee25fa5aa726) - Links rule docs URLs to their canonical trailing-slash form so they no longer redirect.

## 0.21.5

### Patch Changes

- Updated dependencies [[`3374e11`](https://github.com/flint-fyi/flint/commit/3374e115105d2ca9f9cbad33cd3af9b93b1d0929)]:
  - @flint.fyi/core@0.30.0

## 0.21.4

### Patch Changes

- Updated dependencies [[`3ff15cf`](https://github.com/flint-fyi/flint/commit/3ff15cf29201a838766dd14164b19909d9921589), [`59363bf`](https://github.com/flint-fyi/flint/commit/59363bf3d0d4d14e42ab67905144ff5613e0b2a5), [`f5032e7`](https://github.com/flint-fyi/flint/commit/f5032e72ee57e42bd30561a5ba08bc674b89b001), [`a13eac8`](https://github.com/flint-fyi/flint/commit/a13eac87040f4034baf58f58cba7724e870c81d9), [`6c67694`](https://github.com/flint-fyi/flint/commit/6c6769446362489d64d4351b7428bed783f79dab)]:
  - @flint.fyi/utils@0.17.0
  - @flint.fyi/core@0.29.0

## 0.21.3

### Patch Changes

- [#3533](https://github.com/flint-fyi/flint/pull/3533) [`663916f`](https://github.com/flint-fyi/flint/commit/663916fb3753c8157848fb0894c22cc2655bcf4f) - Export the package's `package.json`.
- Updated dependencies [[`ac7c65d`](https://github.com/flint-fyi/flint/commit/ac7c65d0ca4500a7b38fb4fe0dbda600d99d0c39), [`12ad54b`](https://github.com/flint-fyi/flint/commit/12ad54bb504f1c54d215f9b6041fe8a79c263faf), [`c049ab9`](https://github.com/flint-fyi/flint/commit/c049ab9a74c48b2a3c75c2aac26ca33b99a3d6a3), [`663916f`](https://github.com/flint-fyi/flint/commit/663916fb3753c8157848fb0894c22cc2655bcf4f), [`2df6b52`](https://github.com/flint-fyi/flint/commit/2df6b526d4d503e1f2649a092486c7d540d8adda), [`b492077`](https://github.com/flint-fyi/flint/commit/b49207771a419030c8564a90a468f8f82841f9db)]:
  - @flint.fyi/core@0.28.0

## 0.21.2

### Patch Changes

- Updated dependencies [[`6a34cee`](https://github.com/flint-fyi/flint/commit/6a34cee256df6c575793bd9ab8b094ed06e0efe4), [`a32109c`](https://github.com/flint-fyi/flint/commit/a32109c1ef55226efd1c05b853a9651c4d4ece6b), [`b071991`](https://github.com/flint-fyi/flint/commit/b0719910c991f7b4b986062ccb182d31722c9fe2), [`fb6ceba`](https://github.com/flint-fyi/flint/commit/fb6ceba45d56c32294e27afff078736ac8e12e07), [`8950424`](https://github.com/flint-fyi/flint/commit/8950424bd54371e56344eff50f752aba1e5752a3), [`07f1ca7`](https://github.com/flint-fyi/flint/commit/07f1ca70461eff08d4bd096ca5d14f2f82dffc68), [`f02543b`](https://github.com/flint-fyi/flint/commit/f02543b8a418ae793b1b0ead1542db899486e7aa)]:
  - @flint.fyi/core@0.27.0

## 0.21.1

### Patch Changes

- Updated dependencies [[`7d6522c`](https://github.com/flint-fyi/flint/commit/7d6522cf53a5c7f9cf7823cf255e1cbdfef511a3), [`5b63f69`](https://github.com/flint-fyi/flint/commit/5b63f6901ff0d6cfabe4dbf61cb3f0333dc94602)]:
  - @flint.fyi/core@0.26.0

## 0.21.0

### Minor Changes

- [#3168](https://github.com/flint-fyi/flint/pull/3168) [`5d98e15`](https://github.com/flint-fyi/flint/commit/5d98e15aa3aefbd3eaf6df6b4b9ead019a7d1c34) - Drop support for node versions <26.1.0.

### Patch Changes

- Updated dependencies [[`5d98e15`](https://github.com/flint-fyi/flint/commit/5d98e15aa3aefbd3eaf6df6b4b9ead019a7d1c34)]:
  - @flint.fyi/json-language@0.20.0
  - @flint.fyi/utils@0.16.0
  - @flint.fyi/core@0.25.0

## 0.20.0

### Minor Changes

- [#2795](https://github.com/flint-fyi/flint/pull/2795) [`712d902`](https://github.com/flint-fyi/flint/commit/712d9023e236719fb3ff128bb6c6a9b3ee3ade9c) - Add the `repositoryDirectoryValidity` rule.

- [#3118](https://github.com/flint-fyi/flint/pull/3118) [`c737600`](https://github.com/flint-fyi/flint/commit/c7376006022dc527a18e5ab433b81fb9687bdf20) - Begin bundling all package entry points.

### Patch Changes

- Updated dependencies [[`c737600`](https://github.com/flint-fyi/flint/commit/c7376006022dc527a18e5ab433b81fb9687bdf20)]:
  - @flint.fyi/json-language@0.19.0
  - @flint.fyi/utils@0.15.0
  - @flint.fyi/core@0.24.0

## 0.19.2

### Patch Changes

- Updated dependencies [[`7d1bf0a`](https://github.com/flint-fyi/flint/commit/7d1bf0aef3a6eb2f553e36c5018b36ad4d17f022)]:
  - @flint.fyi/json-language@0.18.0

## 0.19.1

### Patch Changes

- [#2788](https://github.com/flint-fyi/flint/pull/2788) [`0f40630`](https://github.com/flint-fyi/flint/commit/0f40630eed7974f6753459c2ff3504ef4bed2267) - Add `filesRedundancy` rule.

- [#2903](https://github.com/flint-fyi/flint/pull/2903) [`74e4581`](https://github.com/flint-fyi/flint/commit/74e45817750088a1092df3d95e75c013335fce86) - Add `propertyOrder` rule, and add `sorting` preset.
  This rule ensures that top-level properties are kept in a consistent order.
- Updated dependencies [[`2ffc7eb`](https://github.com/flint-fyi/flint/commit/2ffc7eb1d0d885fe9b9e758d8bff649a97553380), [`91f1cc2`](https://github.com/flint-fyi/flint/commit/91f1cc2d211f49f2cde6349cbab28548484b42d8), [`5ee9a84`](https://github.com/flint-fyi/flint/commit/5ee9a8413b7a47cad3569a7df185f6e5e198908f), [`9386e9a`](https://github.com/flint-fyi/flint/commit/9386e9ae62269aaf659aad31ee459f6ecf45ca72), [`0e8c8ab`](https://github.com/flint-fyi/flint/commit/0e8c8ab4926792ebe7b5b881e78e2b6e8ae4cd96)]:
  - @flint.fyi/json-language@0.17.0
  - @flint.fyi/core@0.23.0

## 0.19.0

### Minor Changes

- 06f86d3: Add `peerDependenciesMetaRelationship` rule.

### Patch Changes

- Updated dependencies [61076ad]
  - @flint.fyi/core@0.22.0

## 0.18.0

### Minor Changes

- 432d186: Add the `package-json/dependencyUniqueness` rule.
- 320a8ee: Add the `publishConfigRedundancy` rule.

### Patch Changes

- 936d935: Add `peerDependenciesInstallation` rule.
- 32e2925: Add the `emptyFields` rule.
- 9096ae8: Add the `package-json/attribution` rule.
- f9de980: Add the `privatePackageProperties` rule.
- 77f0f53: Add the `exportsSubpathsStyle` rule.

## 0.17.1

### Patch Changes

- 111f8ee: Added package-json/repositoryShorthand rule.
- bfcc3e3: Add `binNameCasing` rule.
- 36d8bb1: Added package-json-validator@1.5.0 validity rules.

## 0.17.0

### Minor Changes

- 6d013fe: Added direct validity rules.
- 94403c7: Added direct presence rules.
- 6d013fe: Add in missing already-present validator rules.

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

## 0.16.1

### Patch Changes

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
