# @flint/cli

## 0.25.2

### Patch Changes

- [#4069](https://github.com/flint-fyi/flint/pull/4069) [`383c1d7`](https://github.com/flint-fyi/flint/commit/383c1d73f237196b28763743a6e44397c2ad3f66) - Applies fixes in a single lint session, re-linting only changed files and their dependents between fixing rounds.
- Updated dependencies [[`dd52989`](https://github.com/flint-fyi/flint/commit/dd52989c388d978a94cb1e715fee5881546801db), [`383c1d7`](https://github.com/flint-fyi/flint/commit/383c1d73f237196b28763743a6e44397c2ad3f66), [`a906a59`](https://github.com/flint-fyi/flint/commit/a906a59f8830674d4f7816d603355d155e28b934), [`9d82cf3`](https://github.com/flint-fyi/flint/commit/9d82cf37d0df7410455a24e4f9eb7350616446e7), [`5d6ec45`](https://github.com/flint-fyi/flint/commit/5d6ec457dcff19b02a930b18fbf61812c0094527)]:
  - @flint.fyi/core@0.33.0

## 0.25.1

### Patch Changes

- [#4400](https://github.com/flint-fyi/flint/pull/4400) [`717da85`](https://github.com/flint-fyi/flint/commit/717da85d566514fdeae4560f17f751ae9f32a443) - Print help for `flint lsp --help` instead of starting the language server, report unknown `flint lsp` flags, and suggest `lsp` for misspelled commands.

- [#3627](https://github.com/flint-fyi/flint/pull/3627) [`a62c7a5`](https://github.com/flint-fyi/flint/commit/a62c7a52860104f4b45314856de4f6f5a6069f4f) - Parse CLI options with `parse-standard-args`, so invalid flags and `--presenter` values print a friendly error and exit with code 2 instead of throwing.
  Add `-h` and `-v` aliases for `--help` and `--version`, and `--no-<flag>` negations for boolean flags.

- [#4356](https://github.com/flint-fyi/flint/pull/4356) [`0563238`](https://github.com/flint-fyi/flint/commit/05632380c59e446484ae29f9dcebd8ade287eb3c) - Skip files the formatter doesn't support, such as `.svelte` files without a Prettier Svelte plugin, instead of reporting them as formatting failures.

- [#4256](https://github.com/flint-fyi/flint/pull/4256) [`a820cf6`](https://github.com/flint-fyi/flint/commit/a820cf64c391273ebbcf24ba86084c4376112988) - Keep file locations and code frames out of language report text, so editors show only the message, and have CLI presenters format each language report's location and code frame from its file path and range.

- [#4196](https://github.com/flint-fyi/flint/pull/4196) [`20fa896`](https://github.com/flint-fyi/flint/commit/20fa8966d8ee336ec20030ec9543cafe4cb13d5e) - Move the TypeScript patch for Vue, Svelte, and Astro support from `@flint.fyi/cli` into the `flint` bin.
  The bin now registers the patch as a Node.js module hook before anything else loads, so every command, including `flint lsp`, shares one patch instead of each entry point installing its own.

- [#4075](https://github.com/flint-fyi/flint/pull/4075) [`dfe6304`](https://github.com/flint-fyi/flint/commit/dfe6304abab5a9dc151ad383b8f182cc1c2e55e3) - Skip the watch session rebuild when the only change is a directory that holds nothing but ignored paths, such as the `node_modules` directory created by the first cache write.
- Updated dependencies [[`0296522`](https://github.com/flint-fyi/flint/commit/0296522105ea64956eb5165f3d3d963f2f649967), [`9152680`](https://github.com/flint-fyi/flint/commit/9152680f02480173726484a7353234d824ce6955), [`496e0c3`](https://github.com/flint-fyi/flint/commit/496e0c3c403603716f1926a35b1f42be2b60143b), [`9c0e756`](https://github.com/flint-fyi/flint/commit/9c0e756d4e77a1841fce18b0f0077278fa9d5b96), [`4ef34fb`](https://github.com/flint-fyi/flint/commit/4ef34fb01f31c751eaa0f0e6092e5b0388fd44ed), [`a820cf6`](https://github.com/flint-fyi/flint/commit/a820cf64c391273ebbcf24ba86084c4376112988), [`59f3977`](https://github.com/flint-fyi/flint/commit/59f3977a45d6029f7f062fc667cbdfa4e6f56170), [`59f3977`](https://github.com/flint-fyi/flint/commit/59f3977a45d6029f7f062fc667cbdfa4e6f56170), [`bdbebdd`](https://github.com/flint-fyi/flint/commit/bdbebdde99626102dc2d72714137489f7fd2c593), [`e051faa`](https://github.com/flint-fyi/flint/commit/e051faac3a7b8733d9274993c1b0db2e0ca466f1), [`59f3977`](https://github.com/flint-fyi/flint/commit/59f3977a45d6029f7f062fc667cbdfa4e6f56170), [`dfe6304`](https://github.com/flint-fyi/flint/commit/dfe6304abab5a9dc151ad383b8f182cc1c2e55e3), [`81f34c7`](https://github.com/flint-fyi/flint/commit/81f34c7f048b6b7b379c36eacc957b328099e09e)]:
  - @flint.fyi/core@0.32.0
  - @flint.fyi/utils@0.18.0

## 0.25.0

### Minor Changes

- [#4193](https://github.com/flint-fyi/flint/pull/4193) [`aeb5002`](https://github.com/flint-fyi/flint/commit/aeb5002b254f265db21156fc875b2e38984909e7) - Add an `lsp` command that starts the Flint language server over stdin and stdout, so editors can run the language server from the `flint` package a project installs.

### Patch Changes

- [#4204](https://github.com/flint-fyi/flint/pull/4204) [`0331c80`](https://github.com/flint-fyi/flint/commit/0331c80d3d1636404e228344707b65e82fce3dd9) - Add OSC 8 terminal hyperlinks for rule IDs with documentation URLs in the `brief` presenter.

- [#4222](https://github.com/flint-fyi/flint/pull/4222) [`549da5c`](https://github.com/flint-fyi/flint/commit/549da5cd4e91b22508e81e5ff8a027cd0a547822) - Report files the formatter cannot parse instead of crashing during the formatting step.

- [#4325](https://github.com/flint-fyi/flint/pull/4325) [`32c80ab`](https://github.com/flint-fyi/flint/commit/32c80ab02ef2043a1e1f2fedcee373bbaefb1863) - Fix the "language reportss" pluralization in the language reports summary.
- Updated dependencies [[`51470d5`](https://github.com/flint-fyi/flint/commit/51470d59f103fd2c16dcd82674a7a03e0806ab6c), [`190bf4d`](https://github.com/flint-fyi/flint/commit/190bf4de2919977bc8b35521ff5163ee358b17ed), [`549da5c`](https://github.com/flint-fyi/flint/commit/549da5cd4e91b22508e81e5ff8a027cd0a547822), [`318efe1`](https://github.com/flint-fyi/flint/commit/318efe1071cee9b7dbf280741803fa60264f36b8), [`42ff7e3`](https://github.com/flint-fyi/flint/commit/42ff7e394ddb348af6c1e27868ba8c76f990d771), [`8761c23`](https://github.com/flint-fyi/flint/commit/8761c23920c71f336fd576db5fa11fe2710c1907), [`b93894e`](https://github.com/flint-fyi/flint/commit/b93894e05e185503c4e6607f7b81eeb1051336f1), [`26a1ad8`](https://github.com/flint-fyi/flint/commit/26a1ad87cf99fa0f1620c8b6d370199199a9cae4), [`2313ceb`](https://github.com/flint-fyi/flint/commit/2313cebc50f2732d3a7c5b3bb2d6959410ce2221)]:
  - @flint.fyi/core@0.31.0
  - @flint.fyi/lsp@0.1.0

## 0.24.0

### Minor Changes

- [#3519](https://github.com/flint-fyi/flint/pull/3519) [`d48d77c`](https://github.com/flint-fyi/flint/commit/d48d77c525852734b3d828f065ea5dfbf253823d) - Use Formatly to detect the project's formatter instead of requiring Prettier as a peer dependency.
  Formatting is skipped when no formatter is detected.

## 0.23.6

### Patch Changes

- [#3806](https://github.com/flint-fyi/flint/pull/3806) [`5b8f63a`](https://github.com/flint-fyi/flint/commit/5b8f63ae865be2cd1bf3276bab6f96d709403cbc) - Re-lint and redraw results in `--interactive --watch` mode as soon as files change.

- [#3926](https://github.com/flint-fyi/flint/pull/3926) [`b5ee5f8`](https://github.com/flint-fyi/flint/commit/b5ee5f8afa3d6b2cc0e2759e58a1f4d28fecea6d) - Adds `createRelayFileSystemWatcher` and uses it in `--watch` mode so TypeScript's file watchers share Flint's one recursive watcher instead of each opening a native one.

- [#3988](https://github.com/flint-fyi/flint/pull/3988) [`89c7250`](https://github.com/flint-fyi/flint/commit/89c7250a72aafbe71642eb4927a539b0bf751463) - Render detailed CLI reports with zero, missing, or narrow terminal widths without crashing, and measure indentation by its visible width.

- [#3987](https://github.com/flint-fyi/flint/pull/3987) [`d3a61e5`](https://github.com/flint-fyi/flint/commit/d3a61e5e5dcb01b7009271e4b569b0bd2c9a26e8) - Display file paths relative to the repository root, or the current directory outside a repository, across CLI presenters.

## 0.23.5

### Patch Changes

- [#2766](https://github.com/flint-fyi/flint/pull/2766) [`3374e11`](https://github.com/flint-fyi/flint/commit/3374e115105d2ca9f9cbad33cd3af9b93b1d0929) - Adds a new `LintSession` class to track the relevant files after each change and only lint the ones that have updated inputs.
  Uses the session in `--watch` mode and rebuilds it when config or fileset changes require a fresh project view.
  Keeps files with global declarations marked in the cache, so editing one still relints everything after a fully cached run.
- Updated dependencies [[`3374e11`](https://github.com/flint-fyi/flint/commit/3374e115105d2ca9f9cbad33cd3af9b93b1d0929)]:
  - @flint.fyi/core@0.30.0

## 0.23.4

### Patch Changes

- [#3509](https://github.com/flint-fyi/flint/pull/3509) [`3ff15cf`](https://github.com/flint-fyi/flint/commit/3ff15cf29201a838766dd14164b19909d9921589) - Print the Flint bug report link from the CLI instead of embedding it in `FlintAssertionError` messages.

- [#3526](https://github.com/flint-fyi/flint/pull/3526) [`f5032e7`](https://github.com/flint-fyi/flint/commit/f5032e72ee57e42bd30561a5ba08bc674b89b001) - Move `createDiskBackedLinterHost` and `isFileSystemCaseSensitive` to a new `@flint.fyi/core/node` entry point, so the main entry no longer imports Node.js built-ins.
  Invalid-config errors no longer print a `Received:` line.

- [#3512](https://github.com/flint-fyi/flint/pull/3512) [`6c67694`](https://github.com/flint-fyi/flint/commit/6c6769446362489d64d4351b7428bed783f79dab) - Print file paths relative to the current directory in the `brief` presenter, and remove the `makeAbsolute` export from `@flint.fyi/utils`.
- Updated dependencies [[`3ff15cf`](https://github.com/flint-fyi/flint/commit/3ff15cf29201a838766dd14164b19909d9921589), [`59363bf`](https://github.com/flint-fyi/flint/commit/59363bf3d0d4d14e42ab67905144ff5613e0b2a5), [`f5032e7`](https://github.com/flint-fyi/flint/commit/f5032e72ee57e42bd30561a5ba08bc674b89b001), [`a13eac8`](https://github.com/flint-fyi/flint/commit/a13eac87040f4034baf58f58cba7724e870c81d9), [`6c67694`](https://github.com/flint-fyi/flint/commit/6c6769446362489d64d4351b7428bed783f79dab)]:
  - @flint.fyi/utils@0.17.0
  - @flint.fyi/core@0.29.0

## 0.23.3

### Patch Changes

- [#3520](https://github.com/flint-fyi/flint/pull/3520) [`686b071`](https://github.com/flint-fyi/flint/commit/686b0716fcea63a23f31b595e6a47dbf136ec03b) - Defer linting dependencies until needed so `--help` and `--version` avoid loading the lint engine and TypeScript.
  Load the TypeScript patch immediately before user configs, and load watch mode, interactive rendering, and formatting only when selected.

- [#3533](https://github.com/flint-fyi/flint/pull/3533) [`663916f`](https://github.com/flint-fyi/flint/commit/663916fb3753c8157848fb0894c22cc2655bcf4f) - Export the package's `package.json`.

- [#3535](https://github.com/flint-fyi/flint/pull/3535) [`9c5e8da`](https://github.com/flint-fyi/flint/commit/9c5e8da73049db7737878e7f2f8eb1ad207f6804) - Replace Chalk with Node.js native terminal styling.
  Report colors retain their RGB values without low-color downconversion, and terminal styling now honors `NO_COLOR` and `NODE_DISABLE_COLORS`.
- Updated dependencies [[`ac7c65d`](https://github.com/flint-fyi/flint/commit/ac7c65d0ca4500a7b38fb4fe0dbda600d99d0c39), [`12ad54b`](https://github.com/flint-fyi/flint/commit/12ad54bb504f1c54d215f9b6041fe8a79c263faf), [`c049ab9`](https://github.com/flint-fyi/flint/commit/c049ab9a74c48b2a3c75c2aac26ca33b99a3d6a3), [`663916f`](https://github.com/flint-fyi/flint/commit/663916fb3753c8157848fb0894c22cc2655bcf4f), [`2df6b52`](https://github.com/flint-fyi/flint/commit/2df6b526d4d503e1f2649a092486c7d540d8adda), [`b492077`](https://github.com/flint-fyi/flint/commit/b49207771a419030c8564a90a468f8f82841f9db)]:
  - @flint.fyi/core@0.28.0

## 0.23.2

### Patch Changes

- [#3222](https://github.com/flint-fyi/flint/pull/3222) [`7f8fd80`](https://github.com/flint-fyi/flint/commit/7f8fd80feb0e71378833675e9c09f6fadb138e36) - Respect `.prettierignore` when checking files with Prettier.
- Updated dependencies [[`6a34cee`](https://github.com/flint-fyi/flint/commit/6a34cee256df6c575793bd9ab8b094ed06e0efe4), [`a32109c`](https://github.com/flint-fyi/flint/commit/a32109c1ef55226efd1c05b853a9651c4d4ece6b), [`b071991`](https://github.com/flint-fyi/flint/commit/b0719910c991f7b4b986062ccb182d31722c9fe2), [`fb6ceba`](https://github.com/flint-fyi/flint/commit/fb6ceba45d56c32294e27afff078736ac8e12e07), [`8950424`](https://github.com/flint-fyi/flint/commit/8950424bd54371e56344eff50f752aba1e5752a3), [`07f1ca7`](https://github.com/flint-fyi/flint/commit/07f1ca70461eff08d4bd096ca5d14f2f82dffc68), [`f02543b`](https://github.com/flint-fyi/flint/commit/f02543b8a418ae793b1b0ead1542db899486e7aa)]:
  - @flint.fyi/core@0.27.0

## 0.23.1

### Patch Changes

- Updated dependencies [[`7d6522c`](https://github.com/flint-fyi/flint/commit/7d6522cf53a5c7f9cf7823cf255e1cbdfef511a3), [`5b63f69`](https://github.com/flint-fyi/flint/commit/5b63f6901ff0d6cfabe4dbf61cb3f0333dc94602)]:
  - @flint.fyi/core@0.26.0

## 0.23.0

### Minor Changes

- [#3168](https://github.com/flint-fyi/flint/pull/3168) [`5d98e15`](https://github.com/flint-fyi/flint/commit/5d98e15aa3aefbd3eaf6df6b4b9ead019a7d1c34) - Drop support for node versions <26.1.0.

### Patch Changes

- Updated dependencies [[`5d98e15`](https://github.com/flint-fyi/flint/commit/5d98e15aa3aefbd3eaf6df6b4b9ead019a7d1c34)]:
  - @flint.fyi/utils@0.16.0
  - @flint.fyi/core@0.25.0

## 0.22.0

### Minor Changes

- [#3118](https://github.com/flint-fyi/flint/pull/3118) [`c737600`](https://github.com/flint-fyi/flint/commit/c7376006022dc527a18e5ab433b81fb9687bdf20) - Begin bundling all package entry points.

### Patch Changes

- [#3136](https://github.com/flint-fyi/flint/pull/3136) [`db27b14`](https://github.com/flint-fyi/flint/commit/db27b14f41e4f3022d019f43038665729302b5e4) - Fixed issue where flint executions in GitHub were not logging a summary (including formatting issues).

- [#3137](https://github.com/flint-fyi/flint/pull/3137) [`894e5f6`](https://github.com/flint-fyi/flint/commit/894e5f6a556662f3761a3c4054cd89f29e627e16) - Lazy load all presenter factories.

- Updated dependencies [[`c737600`](https://github.com/flint-fyi/flint/commit/c7376006022dc527a18e5ab433b81fb9687bdf20)]:
  - @flint.fyi/utils@0.15.0
  - @flint.fyi/core@0.24.0

## 0.21.0

### Minor Changes

- [#3064](https://github.com/flint-fyi/flint/pull/3064) [`1f71b3e`](https://github.com/flint-fyi/flint/commit/1f71b3ef2d31dbe39ff8c967887801912fb28573) - Removed support for TypeScript 5.

## 0.20.0

### Minor Changes

- [#2965](https://github.com/flint-fyi/flint/pull/2965) [`ae6c324`](https://github.com/flint-fyi/flint/commit/ae6c3240fde5ad8f8e056977b434e4382ccf59a0) - Added a `github` presenter that emits GitHub Actions annotations, used automatically when running in GitHub Actions.

## 0.19.4

### Patch Changes

- [#2974](https://github.com/flint-fyi/flint/pull/2974) [`640c509`](https://github.com/flint-fyi/flint/commit/640c5098a9a66979140399416977bcfb2d179f9a) - Add `--skip-formatting` option, which gives users the ability to opt out of formatting after linting completes.

## 0.19.3

### Patch Changes

- [#2939](https://github.com/flint-fyi/flint/pull/2939) [`abcc5d8`](https://github.com/flint-fyi/flint/commit/abcc5d8a3d312b90b7fb1bfc8f48acadd54b2a1e) - Skip files that no longer exist when running Prettier.

- [#2843](https://github.com/flint-fyi/flint/pull/2843) [`f88d7c8`](https://github.com/flint-fyi/flint/commit/f88d7c885ef6d905ddf5e1b4d0111a002615933b) - Route Prettier file reads and writes through the linter host.

- [#2844](https://github.com/flint-fyi/flint/pull/2844) [`f7b868a`](https://github.com/flint-fyi/flint/commit/f7b868ad2f7cb5b7712c743da2f397068fb73de6) - Route CLI renderer file reads through the linter host.

- Updated dependencies [[`5ee9a84`](https://github.com/flint-fyi/flint/commit/5ee9a8413b7a47cad3569a7df185f6e5e198908f)]:
  - @flint.fyi/core@0.23.0

## 0.19.2

### Patch Changes

- 61076ad: Extract `findConfigFileName` and `configFileNameCandidates` from `@flint.fyi/cli` into `@flint.fyi/core` so the CLI, the upcoming LSP server, and other consumers can share a single implementation.
- Updated dependencies [61076ad]
  - @flint.fyi/core@0.22.0

## 0.19.1

### Patch Changes

- fb8d0b6: Correct fixable report counts to say `--fix` instead of `--fixs`.

## 0.19.0

### Minor Changes

- cb7e8a8: Change "diagnostics" nomenclature to "language reports".
  All external references to the term diagnostic or diagnostics are now using the term language report instead.

### Patch Changes

- 1539f14: Improve performance by a factor of 2.
- 8ae55cf: Display summary statistics after linting.
- Updated dependencies [4fc0eef]
- Updated dependencies [57fa268]
- Updated dependencies [dde886f]
- Updated dependencies [1539f14]
- Updated dependencies [0702aa2]
- Updated dependencies [cb7e8a8]
- Updated dependencies [d3f5d17]
  - @flint.fyi/core@0.21.0

## 0.18.0

### Minor Changes

- e257ec4: Use `LinterHost` for linting.
- 6c3453b: Filter file changes in watch mode by cache.
- fe76156: Add support for overriding default cache location.

### Patch Changes

- 5c64fbb: Preserve report url through cache serialization.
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

## 0.17.0

### Minor Changes

- 2fb9715: feat(cli): dynamic data replacement in message

### Patch Changes

- 5d45d64: fix(cli): improve output that has multiple lines
- eb87fbe: fix(cli): correct output with multiple suggestions
- f8bf886: fix(cli): config file link in vscode terminal
- 017f3e3: Feature: spelling plugin typo suggestions
- Updated dependencies [6a5e553]
- Updated dependencies [2fb9715]
- Updated dependencies [3353692]
- Updated dependencies [3561386]
  - @flint.fyi/core@0.19.0

## 0.16.1

### Patch Changes

- 602c75c: chore: rework packaging with tsdown
- Updated dependencies [9a8ecc1]
- Updated dependencies [ff52cb1]
- Updated dependencies [602c75c]
  - @flint.fyi/utils@0.14.0
  - @flint.fyi/core@0.18.1

## 0.16.0

### Minor Changes

- 98de4a9: feat: implement a more complete \`--help\` output
- 1d81a8f: fix!: move runPrettier to @flint/cli, add peer dependency on prettier to prevent skew-induced crashes

### Patch Changes

- e5a1471: fix: additional repo owner updates
- Updated dependencies [1d81a8f]
  - @flint.fyi/core@0.18.0

## 0.15.4

### Patch Changes

- d99170f: fix: add missing ("phantom") dependencies to package.jsons
- edca373: fix(cli): make `runCli` respect passed args
- Updated dependencies [483ee56]
- Updated dependencies [d99170f]
- Updated dependencies [3617e4f]
- Updated dependencies [5e23e96]
- Updated dependencies [3117eaf]
  - @flint.fyi/core@0.17.0
  - @flint.fyi/utils@0.13.3

## 0.15.3

### Patch Changes

- 51aee45: fix(cli): separate multiple diagnostics by newlines in CLI output
- Updated dependencies [5bca9c4]
  - @flint.fyi/core@0.15.2

## 0.15.2

### Patch Changes

- 3d19082: fix: use 0-indexed column and line across codebase
- Updated dependencies [3d19082]
  - @flint.fyi/core@0.15.1

## 0.15.1

### Patch Changes

- 8cab6e7: move wrap-ansi dep into package
- bee0a51: fix: resolve esm url scheme error on windows

## 0.15.0

### Minor Changes

- 7d0d873: add // flint-\* comment directives
- 79f15da: add --skip-diagnostics CLI flag

### Patch Changes

- Updated dependencies [b48f4a9]
- Updated dependencies [7d0d873]
- Updated dependencies [79f15da]
  - @flint.fyi/core@0.15.0

## 0.14.0

### Minor Changes

- aa0bdcb: add --cache-ignore

### Patch Changes

- Updated dependencies [aa0bdcb]
- Updated dependencies [0473d6c]
  - @flint.fyi/core@0.14.0

## 0.13.2

### Patch Changes

- 63b61e5: add --suggestions to CLI
- Updated dependencies [0b80834]
- Updated dependencies [63b61e5]
  - @flint.fyi/core@0.13.5
  - @flint.fyi/utils@0.13.2

## 0.13.1

### Patch Changes

- 9909b48: add README.md
- Updated dependencies [9909b48]
  - @flint.fyi/core@0.13.1
  - @flint.fyi/utils@0.13.1

## 0.13.0

### Minor Changes

- 72ed00b: feat: split into a monorepo

### Patch Changes

- Updated dependencies [72ed00b]
  - @flint/utils@0.13.0
  - @flint/core@0.13.0
