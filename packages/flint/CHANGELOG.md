# flint

## 0.20.3

### Patch Changes

- Updated dependencies [[`dd52989`](https://github.com/flint-fyi/flint/commit/dd52989c388d978a94cb1e715fee5881546801db), [`261af81`](https://github.com/flint-fyi/flint/commit/261af8189a517beedcd7f949b394b217c559050a), [`261af81`](https://github.com/flint-fyi/flint/commit/261af8189a517beedcd7f949b394b217c559050a), [`383c1d7`](https://github.com/flint-fyi/flint/commit/383c1d73f237196b28763743a6e44397c2ad3f66), [`a906a59`](https://github.com/flint-fyi/flint/commit/a906a59f8830674d4f7816d603355d155e28b934), [`9d82cf3`](https://github.com/flint-fyi/flint/commit/9d82cf37d0df7410455a24e4f9eb7350616446e7), [`c43e6e0`](https://github.com/flint-fyi/flint/commit/c43e6e0c0918b93c6a0ac04fc4de92ea70f3fa86), [`261af81`](https://github.com/flint-fyi/flint/commit/261af8189a517beedcd7f949b394b217c559050a), [`ad7dc44`](https://github.com/flint-fyi/flint/commit/ad7dc4433f1268fbcb95ef14bdea3dc01fbfdcec), [`5d6ec45`](https://github.com/flint-fyi/flint/commit/5d6ec457dcff19b02a930b18fbf61812c0094527)]:
  - @flint.fyi/core@0.33.0
  - @flint.fyi/ts@0.27.0
  - @flint.fyi/cli@0.25.2
  - @flint.fyi/package-json@0.22.1
  - @flint.fyi/json@0.18.9
  - @flint.fyi/md@0.17.9
  - @flint.fyi/yaml@0.17.9

## 0.20.2

### Patch Changes

- [#4196](https://github.com/flint-fyi/flint/pull/4196) [`20fa896`](https://github.com/flint-fyi/flint/commit/20fa8966d8ee336ec20030ec9543cafe4cb13d5e) - Move the TypeScript patch for Vue, Svelte, and Astro support from `@flint.fyi/cli` into the `flint` bin.
  The bin now registers the patch as a Node.js module hook before anything else loads, so every command, including `flint lsp`, shares one patch instead of each entry point installing its own.
- Updated dependencies [[`0296522`](https://github.com/flint-fyi/flint/commit/0296522105ea64956eb5165f3d3d963f2f649967), [`47b0985`](https://github.com/flint-fyi/flint/commit/47b0985211a51aa5bea69b76652a8cc9f88d3d37), [`9152680`](https://github.com/flint-fyi/flint/commit/9152680f02480173726484a7353234d824ce6955), [`717da85`](https://github.com/flint-fyi/flint/commit/717da85d566514fdeae4560f17f751ae9f32a443), [`a62c7a5`](https://github.com/flint-fyi/flint/commit/a62c7a52860104f4b45314856de4f6f5a6069f4f), [`496e0c3`](https://github.com/flint-fyi/flint/commit/496e0c3c403603716f1926a35b1f42be2b60143b), [`bdcdd70`](https://github.com/flint-fyi/flint/commit/bdcdd70e0edaef80d43e44bbef4cce5721c72fe3), [`7803a2f`](https://github.com/flint-fyi/flint/commit/7803a2f8e468b98749750d70baf82ae578a1bb34), [`2fc99fa`](https://github.com/flint-fyi/flint/commit/2fc99fa9743a3ee679aeeb471cf4ab5241f5f2c9), [`9c0e756`](https://github.com/flint-fyi/flint/commit/9c0e756d4e77a1841fce18b0f0077278fa9d5b96), [`0563238`](https://github.com/flint-fyi/flint/commit/05632380c59e446484ae29f9dcebd8ade287eb3c), [`4ef34fb`](https://github.com/flint-fyi/flint/commit/4ef34fb01f31c751eaa0f0e6092e5b0388fd44ed), [`a820cf6`](https://github.com/flint-fyi/flint/commit/a820cf64c391273ebbcf24ba86084c4376112988), [`2f00bad`](https://github.com/flint-fyi/flint/commit/2f00bad259fd9721d05dffaa5471811f9c071bb6), [`a6c11cb`](https://github.com/flint-fyi/flint/commit/a6c11cb00e505fd1ad09f469789113b565728aaa), [`adeaec2`](https://github.com/flint-fyi/flint/commit/adeaec21f7a0eafad6ed3c1df067b9f31089b8ce), [`2f00bad`](https://github.com/flint-fyi/flint/commit/2f00bad259fd9721d05dffaa5471811f9c071bb6), [`59f3977`](https://github.com/flint-fyi/flint/commit/59f3977a45d6029f7f062fc667cbdfa4e6f56170), [`59f3977`](https://github.com/flint-fyi/flint/commit/59f3977a45d6029f7f062fc667cbdfa4e6f56170), [`0e8f81e`](https://github.com/flint-fyi/flint/commit/0e8f81ee01cb147b98cab00cb2f96d624a93d3a8), [`6ddefe9`](https://github.com/flint-fyi/flint/commit/6ddefe9391ecbfd97129959e702848d6122456fe), [`e9cd5cd`](https://github.com/flint-fyi/flint/commit/e9cd5cddeaaaaa0eb644c948f734adc09bb09633), [`bdbebdd`](https://github.com/flint-fyi/flint/commit/bdbebdde99626102dc2d72714137489f7fd2c593), [`e051faa`](https://github.com/flint-fyi/flint/commit/e051faac3a7b8733d9274993c1b0db2e0ca466f1), [`c2e44aa`](https://github.com/flint-fyi/flint/commit/c2e44aaf724356a2edf7b7dea4af07bfc3d9cdce), [`20fa896`](https://github.com/flint-fyi/flint/commit/20fa8966d8ee336ec20030ec9543cafe4cb13d5e), [`f4cdf59`](https://github.com/flint-fyi/flint/commit/f4cdf592cb8aab25947f28530b88b89d585dc486), [`52d1129`](https://github.com/flint-fyi/flint/commit/52d1129795912a58fbd345eea8cc20041c526a30), [`4dd31ce`](https://github.com/flint-fyi/flint/commit/4dd31cee8dca4e26a1c9dd99a337365bb777d60e), [`94b0bc1`](https://github.com/flint-fyi/flint/commit/94b0bc175c75c3f7543a3021b006731d23d0b69c), [`dfe6304`](https://github.com/flint-fyi/flint/commit/dfe6304abab5a9dc151ad383b8f182cc1c2e55e3), [`81f34c7`](https://github.com/flint-fyi/flint/commit/81f34c7f048b6b7b379c36eacc957b328099e09e)]:
  - @flint.fyi/core@0.32.0
  - @flint.fyi/ts@0.26.0
  - @flint.fyi/cli@0.25.1
  - @flint.fyi/package-json@0.22.0
  - @flint.fyi/ts-patch@0.17.3
  - @flint.fyi/json@0.18.8
  - @flint.fyi/md@0.17.8
  - @flint.fyi/yaml@0.17.8

## 0.20.1

### Patch Changes

- Updated dependencies [[`0331c80`](https://github.com/flint-fyi/flint/commit/0331c80d3d1636404e228344707b65e82fce3dd9), [`aeb5002`](https://github.com/flint-fyi/flint/commit/aeb5002b254f265db21156fc875b2e38984909e7), [`7b5bf5e`](https://github.com/flint-fyi/flint/commit/7b5bf5e34968ede52cda0a70b9b2128ad8304284), [`51470d5`](https://github.com/flint-fyi/flint/commit/51470d59f103fd2c16dcd82674a7a03e0806ab6c), [`190bf4d`](https://github.com/flint-fyi/flint/commit/190bf4de2919977bc8b35521ff5163ee358b17ed), [`549da5c`](https://github.com/flint-fyi/flint/commit/549da5cd4e91b22508e81e5ff8a027cd0a547822), [`8d28f7a`](https://github.com/flint-fyi/flint/commit/8d28f7a661f2041801ddf46eee47c13339eccbc4), [`32c80ab`](https://github.com/flint-fyi/flint/commit/32c80ab02ef2043a1e1f2fedcee373bbaefb1863), [`429caf4`](https://github.com/flint-fyi/flint/commit/429caf46b60ff1763534edcdb6e966d392ec0b26), [`429caf4`](https://github.com/flint-fyi/flint/commit/429caf46b60ff1763534edcdb6e966d392ec0b26), [`4208058`](https://github.com/flint-fyi/flint/commit/4208058a0e02ea6c542f0da0f8ff9d6d4371193a), [`8761c23`](https://github.com/flint-fyi/flint/commit/8761c23920c71f336fd576db5fa11fe2710c1907), [`b93894e`](https://github.com/flint-fyi/flint/commit/b93894e05e185503c4e6607f7b81eeb1051336f1), [`26a1ad8`](https://github.com/flint-fyi/flint/commit/26a1ad87cf99fa0f1620c8b6d370199199a9cae4), [`09705a7`](https://github.com/flint-fyi/flint/commit/09705a747c261809f78f0bc8eeaf1c65826faded), [`bc22568`](https://github.com/flint-fyi/flint/commit/bc22568fa50ead5a5e85fc796bf3d9b388b7c51f), [`03b134e`](https://github.com/flint-fyi/flint/commit/03b134eb2e234905e270d4748e8d94d32a8f2a54), [`2313ceb`](https://github.com/flint-fyi/flint/commit/2313cebc50f2732d3a7c5b3bb2d6959410ce2221)]:
  - @flint.fyi/cli@0.25.0
  - @flint.fyi/ts@0.25.0
  - @flint.fyi/core@0.31.0
  - @flint.fyi/md@0.17.7
  - @flint.fyi/json@0.18.7
  - @flint.fyi/yaml@0.17.7
  - @flint.fyi/package-json@0.21.7

## 0.20.0

### Minor Changes

- [#3519](https://github.com/flint-fyi/flint/pull/3519) [`d48d77c`](https://github.com/flint-fyi/flint/commit/d48d77c525852734b3d828f065ea5dfbf253823d) - Use Formatly to detect the project's formatter instead of requiring Prettier as a peer dependency.
  Formatting is skipped when no formatter is detected.

### Patch Changes

- [#4087](https://github.com/flint-fyi/flint/pull/4087) [`9a5714a`](https://github.com/flint-fyi/flint/commit/9a5714a9d87004a0814076a77bc9d101ce00ee25) - Release `flint` whenever one of its internal `@flint.fyi/*` dependencies is released, so it no longer stays pinned to older versions such as `@flint.fyi/core@0.28.0`.
- Updated dependencies [[`08a6ce8`](https://github.com/flint-fyi/flint/commit/08a6ce87c9281a87bbc3e064afc6c9f7b82ee13f), [`d48d77c`](https://github.com/flint-fyi/flint/commit/d48d77c525852734b3d828f065ea5dfbf253823d), [`c7a13ba`](https://github.com/flint-fyi/flint/commit/c7a13ba460eaec21eee1f1d5f3c0484a572fc798)]:
  - @flint.fyi/core@0.30.4
  - @flint.fyi/cli@0.24.0

## 0.19.2

### Patch Changes

- [#3520](https://github.com/flint-fyi/flint/pull/3520) [`686b071`](https://github.com/flint-fyi/flint/commit/686b0716fcea63a23f31b595e6a47dbf136ec03b) - Defer linting dependencies until needed so `--help` and `--version` avoid loading the lint engine and TypeScript.
  Load the TypeScript patch immediately before user configs, and load watch mode, interactive rendering, and formatting only when selected.

- [#3533](https://github.com/flint-fyi/flint/pull/3533) [`663916f`](https://github.com/flint-fyi/flint/commit/663916fb3753c8157848fb0894c22cc2655bcf4f) - Export the package's `package.json`.
- Updated dependencies [[`ac7c65d`](https://github.com/flint-fyi/flint/commit/ac7c65d0ca4500a7b38fb4fe0dbda600d99d0c39), [`12ad54b`](https://github.com/flint-fyi/flint/commit/12ad54bb504f1c54d215f9b6041fe8a79c263faf), [`c049ab9`](https://github.com/flint-fyi/flint/commit/c049ab9a74c48b2a3c75c2aac26ca33b99a3d6a3), [`7b37b92`](https://github.com/flint-fyi/flint/commit/7b37b92200a7455e1832ce92df6677092e51676e), [`663916f`](https://github.com/flint-fyi/flint/commit/663916fb3753c8157848fb0894c22cc2655bcf4f), [`2df6b52`](https://github.com/flint-fyi/flint/commit/2df6b526d4d503e1f2649a092486c7d540d8adda), [`b492077`](https://github.com/flint-fyi/flint/commit/b49207771a419030c8564a90a468f8f82841f9db)]:
  - @flint.fyi/core@0.28.0
  - @flint.fyi/ts@0.24.0

## 0.19.1

### Patch Changes

- [#3253](https://github.com/flint-fyi/flint/pull/3253) [`b5d760f`](https://github.com/flint-fyi/flint/commit/b5d760f2faffde6aba466f686ef06b38fad917d2) - Validate out-of-lint-set cache dependencies by timestamp.
- Updated dependencies [[`9372aeb`](https://github.com/flint-fyi/flint/commit/9372aeb77826b628a7d6d6013786bcbb85fd5a4b), [`6a34cee`](https://github.com/flint-fyi/flint/commit/6a34cee256df6c575793bd9ab8b094ed06e0efe4), [`a32109c`](https://github.com/flint-fyi/flint/commit/a32109c1ef55226efd1c05b853a9651c4d4ece6b), [`b071991`](https://github.com/flint-fyi/flint/commit/b0719910c991f7b4b986062ccb182d31722c9fe2), [`fb6ceba`](https://github.com/flint-fyi/flint/commit/fb6ceba45d56c32294e27afff078736ac8e12e07), [`8950424`](https://github.com/flint-fyi/flint/commit/8950424bd54371e56344eff50f752aba1e5752a3), [`07f1ca7`](https://github.com/flint-fyi/flint/commit/07f1ca70461eff08d4bd096ca5d14f2f82dffc68), [`f02543b`](https://github.com/flint-fyi/flint/commit/f02543b8a418ae793b1b0ead1542db899486e7aa)]:
  - @flint.fyi/ts-patch@0.17.0
  - @flint.fyi/core@0.27.0

## 0.19.0

### Minor Changes

- [#3168](https://github.com/flint-fyi/flint/pull/3168) [`5d98e15`](https://github.com/flint-fyi/flint/commit/5d98e15aa3aefbd3eaf6df6b4b9ead019a7d1c34) - Drop support for node versions <26.1.0.

### Patch Changes

- Updated dependencies [[`5d98e15`](https://github.com/flint-fyi/flint/commit/5d98e15aa3aefbd3eaf6df6b4b9ead019a7d1c34)]:
  - @flint.fyi/package-json@0.21.0
  - @flint.fyi/ts-patch@0.16.0
  - @flint.fyi/core@0.25.0
  - @flint.fyi/json@0.18.0
  - @flint.fyi/yaml@0.17.0
  - @flint.fyi/cli@0.23.0
  - @flint.fyi/md@0.17.0
  - @flint.fyi/ts@0.23.0

## 0.18.0

### Minor Changes

- [#3118](https://github.com/flint-fyi/flint/pull/3118) [`c737600`](https://github.com/flint-fyi/flint/commit/c7376006022dc527a18e5ab433b81fb9687bdf20) - Begin bundling all package entry points.

### Patch Changes

- Updated dependencies [[`db27b14`](https://github.com/flint-fyi/flint/commit/db27b14f41e4f3022d019f43038665729302b5e4), [`712d902`](https://github.com/flint-fyi/flint/commit/712d9023e236719fb3ff128bb6c6a9b3ee3ade9c), [`c737600`](https://github.com/flint-fyi/flint/commit/c7376006022dc527a18e5ab433b81fb9687bdf20), [`5cf1562`](https://github.com/flint-fyi/flint/commit/5cf15621bad3527b694a1a99bd35f464d00d5237), [`894e5f6`](https://github.com/flint-fyi/flint/commit/894e5f6a556662f3761a3c4054cd89f29e627e16)]:
  - @flint.fyi/cli@0.22.0
  - @flint.fyi/package-json@0.20.0
  - @flint.fyi/ts-patch@0.15.0
  - @flint.fyi/core@0.24.0
  - @flint.fyi/json@0.17.0
  - @flint.fyi/yaml@0.16.0
  - @flint.fyi/md@0.16.0
  - @flint.fyi/ts@0.22.0

## 0.17.0

### Minor Changes

- [#3064](https://github.com/flint-fyi/flint/pull/3064) [`1f71b3e`](https://github.com/flint-fyi/flint/commit/1f71b3ef2d31dbe39ff8c967887801912fb28573) - Removed support for TypeScript 5.

### Patch Changes

- Updated dependencies [[`1f71b3e`](https://github.com/flint-fyi/flint/commit/1f71b3ef2d31dbe39ff8c967887801912fb28573)]:
  - @flint.fyi/ts-patch@0.14.0
  - @flint.fyi/cli@0.21.0
  - @flint.fyi/ts@0.21.0

## 0.16.0

### Minor Changes

- 0177958: Retry publishing failures.

### Patch Changes

- Updated dependencies [6d013fe]
- Updated dependencies [4fc0eef]
- Updated dependencies [61d1fdf]
- Updated dependencies [ea6be9e]
- Updated dependencies [ced10a1]
- Updated dependencies [94403c7]
- Updated dependencies [57fa268]
- Updated dependencies [dce37c5]
- Updated dependencies [e2c96c6]
- Updated dependencies [dde886f]
- Updated dependencies [1539f14]
- Updated dependencies [0702aa2]
- Updated dependencies [cb7e8a8]
- Updated dependencies [6d013fe]
- Updated dependencies [d3f5d17]
- Updated dependencies [8ae55cf]
  - @flint.fyi/package-json@0.17.0
  - @flint.fyi/core@0.21.0
  - @flint.fyi/ts@0.18.0
  - @flint.fyi/cli@0.19.0

## 0.16.0

### Minor Changes

- 3353692: feat: split languages into dedicated packages

### Patch Changes

- Updated dependencies [6a5e553]
- Updated dependencies [5d45d64]
- Updated dependencies [2fb9715]
- Updated dependencies [de2ff83]
- Updated dependencies [3353692]
- Updated dependencies [eb87fbe]
- Updated dependencies [2e393a1]
- Updated dependencies [3561386]
- Updated dependencies [f8bf886]
- Updated dependencies [017f3e3]
  - @flint.fyi/core@0.19.0
  - @flint.fyi/json@0.16.0
  - @flint.fyi/yaml@0.15.0
  - @flint.fyi/md@0.15.0
  - @flint.fyi/ts@0.16.0
  - @flint.fyi/cli@0.17.0
  - @flint.fyi/package-json@0.16.0
  - @flint.fyi/ts-patch@0.13.5

## 0.15.1

### Patch Changes

- 602c75c: chore: rework packaging with tsdown
- Updated dependencies [f1a6f9e]
- Updated dependencies [ff52cb1]
- Updated dependencies [602c75c]
  - @flint.fyi/ts@0.15.1
  - @flint.fyi/core@0.18.1
  - @flint.fyi/ts-patch@0.13.4
  - @flint.fyi/json@0.15.2
  - @flint.fyi/yaml@0.14.3
  - @flint.fyi/cli@0.16.1
  - @flint.fyi/md@0.14.3

## 0.15.0

### Minor Changes

- 1d81a8f: fix!: move runPrettier to @flint/cli, add peer dependency on prettier to prevent skew-induced crashes

### Patch Changes

- Updated dependencies [98de4a9]
- Updated dependencies [e5a1471]
- Updated dependencies [6541550]
- Updated dependencies [edf1e47]
- Updated dependencies [1d81a8f]
  - @flint.fyi/cli@0.16.0
  - @flint.fyi/ts-patch@0.13.3
  - @flint.fyi/core@0.18.0

## 0.14.1

### Patch Changes

- d99170f: fix: add missing ("phantom") dependencies to package.jsons
- 5e23e96: feat(core): add patching mechanism for `typescript.js` to allow creating TS program with non-TS files
- edca373: fix(cli): make `runCli` respect passed args
- Updated dependencies [483ee56]
- Updated dependencies [d99170f]
- Updated dependencies [3617e4f]
- Updated dependencies [59a78c0]
- Updated dependencies [5e23e96]
- Updated dependencies [618f259]
- Updated dependencies [edca373]
- Updated dependencies [52f8cc4]
- Updated dependencies [46f2d0e]
- Updated dependencies [3117eaf]
  - @flint.fyi/core@0.17.0
  - @flint.fyi/ts@0.15.0
  - @flint.fyi/json@0.15.1
  - @flint.fyi/yaml@0.14.2
  - @flint.fyi/cli@0.15.4
  - @flint.fyi/md@0.14.2

## 0.14.0

### Minor Changes

- c7280e9: use Node's enableCompileCache

### Patch Changes

- Updated dependencies [b48f4a9]
- Updated dependencies [7d0d873]
- Updated dependencies [79f15da]
  - @flint.fyi/core@0.15.0
  - @flint.fyi/json@0.14.0
  - @flint.fyi/cli@0.15.0
  - @flint.fyi/yml@0.14.0
  - @flint.fyi/md@0.14.0
  - @flint.fyi/ts@0.14.0

## 0.13.1

### Patch Changes

- 9909b48: add README.md
- Updated dependencies [9909b48]
  - @flint.fyi/cli@0.13.1
  - @flint.fyi/core@0.13.1
  - @flint.fyi/json@0.13.1
  - @flint.fyi/md@0.13.1
  - @flint.fyi/ts@0.13.1
  - @flint.fyi/yml@0.13.1

## 0.13.0

### Minor Changes

- 72ed00b: feat: split into a monorepo

### Patch Changes

- Updated dependencies [72ed00b]
  - @flint/core@0.13.0
  - @flint/json@0.13.0
  - @flint/cli@0.13.0
  - @flint/yml@0.13.0
  - @flint/md@0.13.0
  - @flint/ts@0.13.0

## [0.11.0](https://github.com/flint-fyi/flint/compare/0.10.3...0.11.0) (2025-06-17)

### Features

- created initial core JSON language plugin ([#91](https://github.com/flint-fyi/flint/issues/91)) ([fea720c](https://github.com/flint-fyi/flint/commit/fea720c369f55c14678752aee9b8dd0b5436adde)), closes [#46](https://github.com/flint-fyi/flint/issues/46)

## [0.10.3](https://github.com/flint-fyi/flint/compare/0.10.2...0.10.3) (2025-06-17)

### Bug Fixes

- stop hardcoding 'typescript' parser ([#90](https://github.com/flint-fyi/flint/issues/90)) ([fa7c862](https://github.com/flint-fyi/flint/commit/fa7c86229755d712a1c8409da58e7493e6cdcf6c)), closes [#84](https://github.com/flint-fyi/flint/issues/84)

## [0.10.2](https://github.com/flint-fyi/flint/compare/0.10.1...0.10.2) (2025-06-17)

### Bug Fixes

- always log formatting result in plain reporter ([#88](https://github.com/flint-fyi/flint/issues/88)) ([a20f10f](https://github.com/flint-fyi/flint/commit/a20f10f3b696bf97100e7ddcc087e94fc1dda86e)), closes [#85](https://github.com/flint-fyi/flint/issues/85)

## [0.10.1](https://github.com/flint-fyi/flint/compare/0.10.0...0.10.1) (2025-06-17)

### Bug Fixes

- allow config 'use' objects without 'rules' ([#87](https://github.com/flint-fyi/flint/issues/87)) ([df6beee](https://github.com/flint-fyi/flint/commit/df6beee3d24012b820fb2452ca5f3fd735ad9385)), closes [#86](https://github.com/flint-fyi/flint/issues/86)

## [0.10.0](https://github.com/flint-fyi/flint/compare/0.9.0...0.10.0) (2025-06-17)

### Features

- also fix formatting with --fix ([#82](https://github.com/flint-fyi/flint/issues/82)) ([82d2ff3](https://github.com/flint-fyi/flint/commit/82d2ff3176142179ffd745338cf4a472e0bd7ed3)), closes [#81](https://github.com/flint-fyi/flint/issues/81)

## [0.9.0](https://github.com/flint-fyi/flint/compare/0.8.0...0.9.0) (2025-06-16)

### Features

- format files with Prettier after linting ([#75](https://github.com/flint-fyi/flint/issues/75)) ([aecb650](https://github.com/flint-fyi/flint/commit/aecb650ca5c02d75b3c47fe6268eca1afc73d8cd)), closes [#49](https://github.com/flint-fyi/flint/issues/49)

## [0.8.0](https://github.com/flint-fyi/flint/compare/0.7.0...0.8.0) (2025-06-13)

### Features

- implemented initial --fix mode ([#74](https://github.com/flint-fyi/flint/issues/74)) ([30891a9](https://github.com/flint-fyi/flint/commit/30891a95718e83b3aab66471f5955b5110df881c)), closes [#69](https://github.com/flint-fyi/flint/issues/69)

## [0.7.0](https://github.com/flint-fyi/flint/compare/0.6.0...0.7.0) (2025-06-13)

### Features

- extract languages concept with TypeScript ([#72](https://github.com/flint-fyi/flint/issues/72)) ([4596862](https://github.com/flint-fyi/flint/commit/45968626000f36a1bb09b3fb6b7a0b61fe9234d6)), closes [#42](https://github.com/flint-fyi/flint/issues/42)

## [0.6.0](https://github.com/flint-fyi/flint/compare/0.5.0...0.6.0) (2025-06-12)

### Features

- add --help and --version to CLI ([#71](https://github.com/flint-fyi/flint/issues/71)) ([2943004](https://github.com/flint-fyi/flint/commit/2943004f694d980ec3ed2211c5e60d5af1bc5736)), closes [#58](https://github.com/flint-fyi/flint/issues/58)

## [0.5.0](https://github.com/flint-fyi/flint/compare/0.4.0...0.5.0) (2025-06-12)

### Features

- expanded rule report data ([#70](https://github.com/flint-fyi/flint/issues/70)) ([b1e0b9a](https://github.com/flint-fyi/flint/commit/b1e0b9a212036bef2823489cde6dcb70a249a011)), closes [#60](https://github.com/flint-fyi/flint/issues/60)

## [0.4.0](https://github.com/flint-fyi/flint/compare/0.3.0...0.4.0) (2025-06-12)

### Features

- added initial CLI ([#24](https://github.com/flint-fyi/flint/issues/24)) ([5647009](https://github.com/flint-fyi/flint/commit/5647009b48c96617eb3231cb1c894a6ae3d00a32)), closes [#38](https://github.com/flint-fyi/flint/issues/38)

## [0.3.0](https://github.com/flint-fyi/flint/compare/0.2.0...0.3.0) (2025-05-22)

### Features

- rules with options or type checking, with passing unit tests ([e6aa4f5](https://github.com/flint-fyi/flint/commit/e6aa4f5dadb27dccbd89499049a54fd8d5915f51))

## [0.2.0](https://github.com/flint-fyi/flint/compare/f411df5890399bc62e1794e6839562e6c1bd131d...0.2.0) (2025-05-22)

### Features

- initialized repo ✨ ([f411df5](https://github.com/flint-fyi/flint/commit/f411df5890399bc62e1794e6839562e6c1bd131d))

### Bug Fixes

- add bin and correct README.md from template ([6a0eefa](https://github.com/flint-fyi/flint/commit/6a0eefa3e8e625704b0bb547bf5c83512388974f))
- bump package to 0.1.0, so it'll publish as 0.1.1 ([84014be](https://github.com/flint-fyi/flint/commit/84014beb2ab4da1fc7b23cb8a0fc113bbbcb5c52))
