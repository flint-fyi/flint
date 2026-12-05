# @flint.fyi/lsp

## 0.1.0

### Minor Changes

- [#2537](https://github.com/flint-fyi/flint/pull/2537) [`318efe1`](https://github.com/flint-fyi/flint/commit/318efe1071cee9b7dbf280741803fa60264f36b8) - Add an experimental `@flint.fyi/lsp` package that implements a Language Server Protocol server backed by `LintSession`.
  It publishes diagnostics for open documents on edit and re-lints transitive dependents of changed files.
  The package ships a `flint-lsp` bin so editors can spawn it directly without going through `flint`.
