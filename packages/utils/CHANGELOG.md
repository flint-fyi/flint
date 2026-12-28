# @flint/utils

## 0.18.0

### Minor Changes

- [#4347](https://github.com/flint-fyi/flint/pull/4347) [`59f3977`](https://github.com/flint-fyi/flint/commit/59f3977a45d6029f7f062fc667cbdfa4e6f56170) - Added `flatten` and `AnyLevelDeep`, moved from `@flint.fyi/core`, with `flatten` accepting readonly arrays.

## 0.17.0

### Minor Changes

- [#3509](https://github.com/flint-fyi/flint/pull/3509) [`3ff15cf`](https://github.com/flint-fyi/flint/commit/3ff15cf29201a838766dd14164b19909d9921589) - Print the Flint bug report link from the CLI instead of embedding it in `FlintAssertionError` messages.

- [#3512](https://github.com/flint-fyi/flint/pull/3512) [`6c67694`](https://github.com/flint-fyi/flint/commit/6c6769446362489d64d4351b7428bed783f79dab) - Print file paths relative to the current directory in the `brief` presenter, and remove the `makeAbsolute` export from `@flint.fyi/utils`.

## 0.16.1

### Patch Changes

- [#3533](https://github.com/flint-fyi/flint/pull/3533) [`663916f`](https://github.com/flint-fyi/flint/commit/663916fb3753c8157848fb0894c22cc2655bcf4f) - Export the package's `package.json`.

## 0.16.0

### Minor Changes

- [#3168](https://github.com/flint-fyi/flint/pull/3168) [`5d98e15`](https://github.com/flint-fyi/flint/commit/5d98e15aa3aefbd3eaf6df6b4b9ead019a7d1c34) - Drop support for node versions <26.1.0.

## 0.15.0

### Minor Changes

- [#3118](https://github.com/flint-fyi/flint/pull/3118) [`c737600`](https://github.com/flint-fyi/flint/commit/c7376006022dc527a18e5ab433b81fb9687bdf20) - Begin bundling all package entry points.

## 0.14.1

### Patch Changes

- 8d1a1b1: Correct general-bug.yaml number from 03 to 04.

## 0.14.0

### Minor Changes

- 9a8ecc1: feat(utils): add assertion helpers

### Patch Changes

- 602c75c: chore: rework packaging with tsdown

## 0.13.3

### Patch Changes

- d99170f: fix: add missing ("phantom") dependencies to package.jsons

## 0.13.2

### Patch Changes

- 63b61e5: add --suggestions to CLI

## 0.13.1

### Patch Changes

- 9909b48: add README.md

## 0.13.0

### Minor Changes

- 72ed00b: feat: split into a monorepo
