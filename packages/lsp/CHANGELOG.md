# @flint.fyi/lsp

## 0.1.2

### Patch Changes

- Updated dependencies [[`dd52989`](https://github.com/flint-fyi/flint/commit/dd52989c388d978a94cb1e715fee5881546801db), [`383c1d7`](https://github.com/flint-fyi/flint/commit/383c1d73f237196b28763743a6e44397c2ad3f66), [`a906a59`](https://github.com/flint-fyi/flint/commit/a906a59f8830674d4f7816d603355d155e28b934), [`9d82cf3`](https://github.com/flint-fyi/flint/commit/9d82cf37d0df7410455a24e4f9eb7350616446e7), [`5d6ec45`](https://github.com/flint-fyi/flint/commit/5d6ec457dcff19b02a930b18fbf61812c0094527)]:
  - @flint.fyi/core@0.33.0

## 0.1.1

### Patch Changes

- Updated dependencies [[`0296522`](https://github.com/flint-fyi/flint/commit/0296522105ea64956eb5165f3d3d963f2f649967), [`9152680`](https://github.com/flint-fyi/flint/commit/9152680f02480173726484a7353234d824ce6955), [`496e0c3`](https://github.com/flint-fyi/flint/commit/496e0c3c403603716f1926a35b1f42be2b60143b), [`9c0e756`](https://github.com/flint-fyi/flint/commit/9c0e756d4e77a1841fce18b0f0077278fa9d5b96), [`4ef34fb`](https://github.com/flint-fyi/flint/commit/4ef34fb01f31c751eaa0f0e6092e5b0388fd44ed), [`a820cf6`](https://github.com/flint-fyi/flint/commit/a820cf64c391273ebbcf24ba86084c4376112988), [`59f3977`](https://github.com/flint-fyi/flint/commit/59f3977a45d6029f7f062fc667cbdfa4e6f56170), [`59f3977`](https://github.com/flint-fyi/flint/commit/59f3977a45d6029f7f062fc667cbdfa4e6f56170), [`bdbebdd`](https://github.com/flint-fyi/flint/commit/bdbebdde99626102dc2d72714137489f7fd2c593), [`e051faa`](https://github.com/flint-fyi/flint/commit/e051faac3a7b8733d9274993c1b0db2e0ca466f1), [`59f3977`](https://github.com/flint-fyi/flint/commit/59f3977a45d6029f7f062fc667cbdfa4e6f56170), [`dfe6304`](https://github.com/flint-fyi/flint/commit/dfe6304abab5a9dc151ad383b8f182cc1c2e55e3), [`81f34c7`](https://github.com/flint-fyi/flint/commit/81f34c7f048b6b7b379c36eacc957b328099e09e)]:
  - @flint.fyi/core@0.32.0
  - @flint.fyi/utils@0.18.0

## 0.1.0

### Minor Changes

- [#2537](https://github.com/flint-fyi/flint/pull/2537) [`318efe1`](https://github.com/flint-fyi/flint/commit/318efe1071cee9b7dbf280741803fa60264f36b8) - Add an experimental `@flint.fyi/lsp` package that implements a Language Server Protocol server backed by `LintSession`.
  It publishes diagnostics for open documents on edit and re-lints transitive dependents of changed files.

### Patch Changes

- [#4217](https://github.com/flint-fyi/flint/pull/4217) [`42ff7e3`](https://github.com/flint-fyi/flint/commit/42ff7e394ddb348af6c1e27868ba8c76f990d771) - Read code action reports from the `LintSession`'s stored results instead of a separate copy kept by the LSP server.
- Updated dependencies [[`51470d5`](https://github.com/flint-fyi/flint/commit/51470d59f103fd2c16dcd82674a7a03e0806ab6c), [`190bf4d`](https://github.com/flint-fyi/flint/commit/190bf4de2919977bc8b35521ff5163ee358b17ed), [`549da5c`](https://github.com/flint-fyi/flint/commit/549da5cd4e91b22508e81e5ff8a027cd0a547822), [`8761c23`](https://github.com/flint-fyi/flint/commit/8761c23920c71f336fd576db5fa11fe2710c1907), [`b93894e`](https://github.com/flint-fyi/flint/commit/b93894e05e185503c4e6607f7b81eeb1051336f1), [`26a1ad8`](https://github.com/flint-fyi/flint/commit/26a1ad87cf99fa0f1620c8b6d370199199a9cae4), [`2313ceb`](https://github.com/flint-fyi/flint/commit/2313cebc50f2732d3a7c5b3bb2d6959410ce2221)]:
  - @flint.fyi/core@0.31.0
