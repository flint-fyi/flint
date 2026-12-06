# @flint.fyi/lsp

## 0.1.0

### Minor Changes

- [#2537](https://github.com/flint-fyi/flint/pull/2537) [`318efe1`](https://github.com/flint-fyi/flint/commit/318efe1071cee9b7dbf280741803fa60264f36b8) - Add an experimental `@flint.fyi/lsp` package that implements a Language Server Protocol server backed by `LintSession`.
  It publishes diagnostics for open documents on edit and re-lints transitive dependents of changed files.
  The package ships a `flint-lsp` bin so editors can spawn it directly without going through `flint`.

### Patch Changes

- Updated dependencies [[`51470d5`](https://github.com/flint-fyi/flint/commit/51470d59f103fd2c16dcd82674a7a03e0806ab6c), [`26a1ad8`](https://github.com/flint-fyi/flint/commit/26a1ad87cf99fa0f1620c8b6d370199199a9cae4), [`2313ceb`](https://github.com/flint-fyi/flint/commit/2313cebc50f2732d3a7c5b3bb2d6959410ce2221)]:
  - @flint.fyi/core@0.31.0
