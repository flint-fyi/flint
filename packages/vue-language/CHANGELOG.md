# @flint.fyi/vue-language

## 0.5.0

### Minor Changes

- [#4178](https://github.com/flint-fyi/flint/pull/4178) [`4ef34fb`](https://github.com/flint-fyi/flint/commit/4ef34fb01f31c751eaa0f0e6092e5b0388fd44ed) - Require a `kind` on language reports that marks whether each one comes from parsing (`"syntax"`) or later analysis (`"semantic"`).

### Patch Changes

- [#4256](https://github.com/flint-fyi/flint/pull/4256) [`a820cf6`](https://github.com/flint-fyi/flint/commit/a820cf64c391273ebbcf24ba86084c4376112988) - Keep file locations and code frames out of language report text, so editors show only the message, and have CLI presenters format each language report's location and code frame from its file path and range.

- [#4394](https://github.com/flint-fyi/flint/pull/4394) [`09a3218`](https://github.com/flint-fyi/flint/commit/09a32185f49902428a473a9c14440feecb82040d) - Report Astro, Svelte, and Vue template comment directives without a selection instead of crashing.
- Updated dependencies [[`496e0c3`](https://github.com/flint-fyi/flint/commit/496e0c3c403603716f1926a35b1f42be2b60143b), [`9c0e756`](https://github.com/flint-fyi/flint/commit/9c0e756d4e77a1841fce18b0f0077278fa9d5b96), [`4ef34fb`](https://github.com/flint-fyi/flint/commit/4ef34fb01f31c751eaa0f0e6092e5b0388fd44ed), [`a820cf6`](https://github.com/flint-fyi/flint/commit/a820cf64c391273ebbcf24ba86084c4376112988), [`a7afd76`](https://github.com/flint-fyi/flint/commit/a7afd76757476f4155f9b3c085d14c611ab6a5a5), [`23843e6`](https://github.com/flint-fyi/flint/commit/23843e6c9261601e9485ff9c4acd045838ad0434), [`59f3977`](https://github.com/flint-fyi/flint/commit/59f3977a45d6029f7f062fc667cbdfa4e6f56170), [`94b0bc1`](https://github.com/flint-fyi/flint/commit/94b0bc175c75c3f7543a3021b006731d23d0b69c)]:
  - @flint.fyi/typescript-language@0.23.0
  - @flint.fyi/volar-language@0.5.0
  - @flint.fyi/utils@0.18.0

## 0.4.4

### Patch Changes

- Updated dependencies [[`51470d5`](https://github.com/flint-fyi/flint/commit/51470d59f103fd2c16dcd82674a7a03e0806ab6c), [`190bf4d`](https://github.com/flint-fyi/flint/commit/190bf4de2919977bc8b35521ff5163ee358b17ed), [`dcc0412`](https://github.com/flint-fyi/flint/commit/dcc041275f233317d3b37cc98f2b77f4eda102e5), [`d68aa29`](https://github.com/flint-fyi/flint/commit/d68aa29753d211c8ebcb7f15eab38d0f5b58c097), [`2f885e7`](https://github.com/flint-fyi/flint/commit/2f885e7aa7fc8575638fd89a46afd7540eb7bbc2)]:
  - @flint.fyi/typescript-language@0.22.0

## 0.4.3

### Patch Changes

- [#3673](https://github.com/flint-fyi/flint/pull/3673) [`70245a4`](https://github.com/flint-fyi/flint/commit/70245a4dd349ded7cd5ac38af02cdcd5802f4f3b) - Preserve Vue diagnostics on generated `__VLS_unwrap` calls without relaxing source mapping for fixes or suggestions.

## 0.4.2

### Patch Changes

- Updated dependencies [[`3ff15cf`](https://github.com/flint-fyi/flint/commit/3ff15cf29201a838766dd14164b19909d9921589), [`6c67694`](https://github.com/flint-fyi/flint/commit/6c6769446362489d64d4351b7428bed783f79dab)]:
  - @flint.fyi/utils@0.17.0

## 0.4.1

### Patch Changes

- [#3470](https://github.com/flint-fyi/flint/pull/3470) [`ac7c65d`](https://github.com/flint-fyi/flint/commit/ac7c65d0ca4500a7b38fb4fe0dbda600d99d0c39) - Use the host's current directory instead of `process.cwd()` for language report locations and file paths.

- [#3533](https://github.com/flint-fyi/flint/pull/3533) [`663916f`](https://github.com/flint-fyi/flint/commit/663916fb3753c8157848fb0894c22cc2655bcf4f) - Export the package's `package.json`.

## 0.4.0

### Minor Changes

- [#3366](https://github.com/flint-fyi/flint/pull/3366) [`9372aeb`](https://github.com/flint-fyi/flint/commit/9372aeb77826b628a7d6d6013786bcbb85fd5a4b) - Raised the minimum supported TypeScript version to 6.0.3, removing remaining TypeScript 5 support.

### Patch Changes

- Updated dependencies [[`9372aeb`](https://github.com/flint-fyi/flint/commit/9372aeb77826b628a7d6d6013786bcbb85fd5a4b)]:
  - @flint.fyi/ts-patch@0.17.0
  - @flint.fyi/typescript-language@0.21.0
  - @flint.fyi/volar-language@0.4.0

## 0.3.0

### Minor Changes

- [#3168](https://github.com/flint-fyi/flint/pull/3168) [`5d98e15`](https://github.com/flint-fyi/flint/commit/5d98e15aa3aefbd3eaf6df6b4b9ead019a7d1c34) - Drop support for node versions <26.1.0.

### Patch Changes

- Updated dependencies [[`5d98e15`](https://github.com/flint-fyi/flint/commit/5d98e15aa3aefbd3eaf6df6b4b9ead019a7d1c34), [`d9e9c91`](https://github.com/flint-fyi/flint/commit/d9e9c91523d2b2601fd615a7305c9edc7e7cf4f8), [`3f8e15d`](https://github.com/flint-fyi/flint/commit/3f8e15d092d0177bcbf0de75718a075bf5fb4c21)]:
  - @flint.fyi/typescript-language@0.20.0
  - @flint.fyi/volar-language@0.3.0
  - @flint.fyi/ts-patch@0.16.0
  - @flint.fyi/utils@0.16.0

## 0.2.0

### Minor Changes

- [#3118](https://github.com/flint-fyi/flint/pull/3118) [`c737600`](https://github.com/flint-fyi/flint/commit/c7376006022dc527a18e5ab433b81fb9687bdf20) - Begin bundling all package entry points.

### Patch Changes

- Updated dependencies [[`c737600`](https://github.com/flint-fyi/flint/commit/c7376006022dc527a18e5ab433b81fb9687bdf20)]:
  - @flint.fyi/typescript-language@0.19.0
  - @flint.fyi/volar-language@0.2.0
  - @flint.fyi/ts-patch@0.15.0
  - @flint.fyi/utils@0.15.0

## 0.1.2

### Patch Changes

- Updated dependencies [[`1f71b3e`](https://github.com/flint-fyi/flint/commit/1f71b3ef2d31dbe39ff8c967887801912fb28573)]:
  - @flint.fyi/ts-patch@0.14.0

## 0.1.1

### Patch Changes

- [#2856](https://github.com/flint-fyi/flint/pull/2856) [`5ee9a84`](https://github.com/flint-fyi/flint/commit/5ee9a8413b7a47cad3569a7df185f6e5e198908f) - Add structured source metadata to language reports.

## 0.1.0

### Minor Changes

- d5c59ec: Introduce Vue language.

### Patch Changes

- Updated dependencies [57fa268]
- Updated dependencies [0702aa2]
- Updated dependencies [cb7e8a8]
  - @flint.fyi/typescript-language@0.18.0
  - @flint.fyi/volar-language@0.1.0
