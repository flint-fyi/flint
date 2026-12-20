# @flint.fyi/lsp

## 0.1.0

### Minor Changes

- [#2537](https://github.com/flint-fyi/flint/pull/2537) [`318efe1`](https://github.com/flint-fyi/flint/commit/318efe1071cee9b7dbf280741803fa60264f36b8) - Add an experimental `@flint.fyi/lsp` package that implements a Language Server Protocol server backed by `LintSession`.
  It publishes diagnostics for open documents on edit and re-lints transitive dependents of changed files.

### Patch Changes

- [#4217](https://github.com/flint-fyi/flint/pull/4217) [`42ff7e3`](https://github.com/flint-fyi/flint/commit/42ff7e394ddb348af6c1e27868ba8c76f990d771) - Read code action reports from the `LintSession`'s stored results instead of a separate copy kept by the LSP server.
- Updated dependencies [[`51470d5`](https://github.com/flint-fyi/flint/commit/51470d59f103fd2c16dcd82674a7a03e0806ab6c), [`190bf4d`](https://github.com/flint-fyi/flint/commit/190bf4de2919977bc8b35521ff5163ee358b17ed), [`549da5c`](https://github.com/flint-fyi/flint/commit/549da5cd4e91b22508e81e5ff8a027cd0a547822), [`8761c23`](https://github.com/flint-fyi/flint/commit/8761c23920c71f336fd576db5fa11fe2710c1907), [`b93894e`](https://github.com/flint-fyi/flint/commit/b93894e05e185503c4e6607f7b81eeb1051336f1), [`26a1ad8`](https://github.com/flint-fyi/flint/commit/26a1ad87cf99fa0f1620c8b6d370199199a9cae4), [`2313ceb`](https://github.com/flint-fyi/flint/commit/2313cebc50f2732d3a7c5b3bb2d6959410ce2221)]:
  - @flint.fyi/core@0.31.0
