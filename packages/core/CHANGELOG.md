# @flint/core

## 0.33.0

### Minor Changes

- [#4420](https://github.com/flint-fyi/flint/pull/4420) [`a906a59`](https://github.com/flint-fyi/flint/commit/a906a59f8830674d4f7816d603355d155e28b934) - Respect `.git/info/exclude` when running Flint at the root of a Git worktree, including linked worktrees.
  Patterns in `.gitignore` take precedence.

- [#4340](https://github.com/flint-fyi/flint/pull/4340) [`5d6ec45`](https://github.com/flint-fyi/flint/commit/5d6ec457dcff19b02a930b18fbf61812c0094527) - Language file factories can create unparsed files for source text that failed to parse: such a file has language reports but no services or `runFileVisitors`, and rules don't visit it.

### Patch Changes

- [#4428](https://github.com/flint-fyi/flint/pull/4428) [`dd52989`](https://github.com/flint-fyi/flint/commit/dd52989c388d978a94cb1e715fee5881546801db) - Name the earlier comment directive, not the redundant one, when reporting that a selection is already disabled.

- [#4069](https://github.com/flint-fyi/flint/pull/4069) [`383c1d7`](https://github.com/flint-fyi/flint/commit/383c1d73f237196b28763743a6e44397c2ad3f66) - Applies fixes in a single lint session, re-linting only changed files and their dependents between fixing rounds.

- [#4408](https://github.com/flint-fyi/flint/pull/4408) [`9d82cf3`](https://github.com/flint-fyi/flint/commit/9d82cf37d0df7410455a24e4f9eb7350616446e7) - Match `.gitignore` patterns using the host file system's case sensitivity.
  Keep ignore checks within the working directory even when a sibling directory shares its name prefix.

## 0.32.0

### Minor Changes

- [#4326](https://github.com/flint-fyi/flint/pull/4326) [`9152680`](https://github.com/flint-fyi/flint/commit/9152680f02480173726484a7353234d824ce6955) - Stamped cache entries with the time their lint pass started, so files edited during linting are re-linted on the next run.
  `FinalizedFileResults` requires a `timestamp`, and `finalizeFileResults` takes it as a parameter.

- [#4216](https://github.com/flint-fyi/flint/pull/4216) [`496e0c3`](https://github.com/flint-fyi/flint/commit/496e0c3c403603716f1926a35b1f42be2b60143b) - Groups rule visitors in core, so each file's `runFileVisitors` receives subscriptions grouped by node name, and adds `getFileVisitorSubscriptions` for ASTs whose nodes are not named by `node.type`.

- [#4141](https://github.com/flint-fyi/flint/pull/4141) [`9c0e756`](https://github.com/flint-fyi/flint/commit/9c0e756d4e77a1841fce18b0f0077278fa9d5b96) - Removes `AnyLanguage`, `AnyLanguageFile`, and `AnyLanguageFileFactory`: each rule's `setup` returns an `addFileVisitors` bound to its language's node and service types, so the runner never handles erased types.
  `LanguageFile` no longer exposes `services`, which only its language and that language's rules can read, and `Language.extendServices` creates views for rules that use services only some files provide.

  Language authors also see these type changes:

  - `LanguageFile.runFileVisitors` takes no arguments, because each rule adds its visitors to a file through `addFileVisitors`.
  - `FileVisitorSubscription` is a `(node) => void` function instead of `{ services, visitor }`.
  - `FileVisitors` is an object of `(node) => void` functions keyed by node name instead of `{ services, visitors }`.
  - `GroupedFileVisitors`, `LanguageFile`, `LanguageFileBase`, `LanguageFileFactory`, and `SubscriptionsByName` no longer take a services type parameter.

- [#4178](https://github.com/flint-fyi/flint/pull/4178) [`4ef34fb`](https://github.com/flint-fyi/flint/commit/4ef34fb01f31c751eaa0f0e6092e5b0388fd44ed) - Require a `kind` on language reports that marks whether each one comes from parsing (`"syntax"`) or later analysis (`"semantic"`).

### Patch Changes

- [#4238](https://github.com/flint-fyi/flint/pull/4238) [`0296522`](https://github.com/flint-fyi/flint/commit/0296522105ea64956eb5165f3d3d963f2f649967) - Apply each report's fix as a whole or not at all, so overlapping fixes no longer leave half-applied edits.

- [#4256](https://github.com/flint-fyi/flint/pull/4256) [`a820cf6`](https://github.com/flint-fyi/flint/commit/a820cf64c391273ebbcf24ba86084c4376112988) - Keep file locations and code frames out of language report text, so editors show only the message, and have CLI presenters format each language report's location and code frame from its file path and range.

- [#4347](https://github.com/flint-fyi/flint/pull/4347) [`59f3977`](https://github.com/flint-fyi/flint/commit/59f3977a45d6029f7f062fc667cbdfa4e6f56170) - Marked report fix arrays, suggestion file change arrays, and change `id`s as `readonly`, and made `DirectivesFilterer.filter` accept a readonly array of reports.

- [#4347](https://github.com/flint-fyi/flint/pull/4347) [`59f3977`](https://github.com/flint-fyi/flint/commit/59f3977a45d6029f7f062fc667cbdfa4e6f56170) - Marked the `reports` of `FileResults` and `FileCacheStorage` as `readonly`.

- [#4068](https://github.com/flint-fyi/flint/pull/4068) [`bdbebdd`](https://github.com/flint-fyi/flint/commit/bdbebdde99626102dc2d72714137489f7fd2c593) - Skips applying fixes to files whose contents changed after they were linted.

- [#4323](https://github.com/flint-fyi/flint/pull/4323) [`e051faa`](https://github.com/flint-fyi/flint/commit/e051faac3a7b8733d9274993c1b0db2e0ca466f1) - `writeToCache` skips writing when every file's results were restored from the cache and no cached file was deleted, so single and fixing runs with no changes leave the cache file untouched.

- [#4075](https://github.com/flint-fyi/flint/pull/4075) [`dfe6304`](https://github.com/flint-fyi/flint/commit/dfe6304abab5a9dc151ad383b8f182cc1c2e55e3) - Skip the watch session rebuild when the only change is a directory that holds nothing but ignored paths, such as the `node_modules` directory created by the first cache write.

- [#4396](https://github.com/flint-fyi/flint/pull/4396) [`81f34c7`](https://github.com/flint-fyi/flint/commit/81f34c7f048b6b7b379c36eacc957b328099e09e) - Report comment directives whose selection is only whitespace as missing a selection.
- Updated dependencies [[`59f3977`](https://github.com/flint-fyi/flint/commit/59f3977a45d6029f7f062fc667cbdfa4e6f56170)]:
  - @flint.fyi/utils@0.18.0

## 0.31.0

### Minor Changes

- [#4120](https://github.com/flint-fyi/flint/pull/4120) [`51470d5`](https://github.com/flint-fyi/flint/commit/51470d59f103fd2c16dcd82674a7a03e0806ab6c) - Types visitor dispatch by each language's node map, so `runFileVisitorSubscriptions` only runs subscriptions on the node whose `type` matches their key.

- [#4215](https://github.com/flint-fyi/flint/pull/4215) [`190bf4d`](https://github.com/flint-fyi/flint/commit/190bf4de2919977bc8b35521ff5163ee358b17ed) - Language file factories provide `runFileVisitors`, `getFileCacheImpacts`, and `getLanguageReports` on each file they create, instead of on the language definition.

- [#4126](https://github.com/flint-fyi/flint/pull/4126) [`26a1ad8`](https://github.com/flint-fyi/flint/commit/26a1ad87cf99fa0f1620c8b6d370199199a9cae4) - Moves `runFileVisitors`, `getFileCacheImpacts`, and `getLanguageReports` from `Language` onto each `LanguageFile` its language creates, so a language's members only ever receive files it created.
  `RuleCreator.createRule` infers its node and service types from the language, replacing the removed `GetLanguageAstNodesByName` and `GetLanguageFileServices` types.

### Patch Changes

- [#4222](https://github.com/flint-fyi/flint/pull/4222) [`549da5c`](https://github.com/flint-fyi/flint/commit/549da5cd4e91b22508e81e5ff8a027cd0a547822) - Report files the formatter cannot parse instead of crashing during the formatting step.

- [#4316](https://github.com/flint-fyi/flint/pull/4316) [`8761c23`](https://github.com/flint-fyi/flint/commit/8761c23920c71f336fd576db5fa11fe2710c1907) - Fixed a rule with `presets: []` widening its plugin's preset names to `string`, which made each preset possibly `undefined`.

- [#4315](https://github.com/flint-fyi/flint/pull/4315) [`b93894e`](https://github.com/flint-fyi/flint/commit/b93894e05e185503c4e6607f7b81eeb1051336f1) - Marked `FileChange`'s `range` and `text` as `readonly`, since fixes are not modified after a rule reports them.

- [#4071](https://github.com/flint-fyi/flint/pull/4071) [`2313ceb`](https://github.com/flint-fyi/flint/commit/2313cebc50f2732d3a7c5b3bb2d6959410ce2221) - Makes the disk-backed host's file and directory watchers keep the process running, matching TypeScript's own watchers, so `flint --watch` without `--interactive` keeps re-linting changed files until it is stopped.

## 0.30.4

### Patch Changes

- [#4078](https://github.com/flint-fyi/flint/pull/4078) [`08a6ce8`](https://github.com/flint-fyi/flint/commit/08a6ce87c9281a87bbc3e064afc6c9f7b82ee13f) - Added descriptive secondary messages and suggestions for comment directive reports.

- [#4064](https://github.com/flint-fyi/flint/pull/4064) [`c7a13ba`](https://github.com/flint-fyi/flint/commit/c7a13ba460eaec21eee1f1d5f3c0484a572fc798) - Re-lints all cached files when a changed file becomes a global cache dependency.

## 0.30.3

### Patch Changes

- [#3926](https://github.com/flint-fyi/flint/pull/3926) [`b5ee5f8`](https://github.com/flint-fyi/flint/commit/b5ee5f8afa3d6b2cc0e2759e58a1f4d28fecea6d) - Adds `createRelayFileSystemWatcher` and uses it in `--watch` mode so TypeScript's file watchers share Flint's one recursive watcher instead of each opening a native one.

- [#3927](https://github.com/flint-fyi/flint/pull/3927) [`8132b3b`](https://github.com/flint-fyi/flint/commit/8132b3b66eb2076d114be7d0cd7f61b0c42791c8) - Share one native watcher between disk host watchers of the same path, avoiding `MaxListenersExceededWarning` when many watchers target one file.

## 0.30.2

### Patch Changes

- [#3673](https://github.com/flint-fyi/flint/pull/3673) [`70245a4`](https://github.com/flint-fyi/flint/commit/70245a4dd349ded7cd5ac38af02cdcd5802f4f3b) - Preserve Vue diagnostics on generated `__VLS_unwrap` calls without relaxing source mapping for fixes or suggestions.

## 0.30.1

### Patch Changes

- [#3742](https://github.com/flint-fyi/flint/pull/3742) [`348a945`](https://github.com/flint-fyi/flint/commit/348a945368205fce1b7ad4cfcfafba73edd94ff1) - Evaluate `.gitignore` rules once per path during file discovery instead of once per matched file and `use` group.

- [#3743](https://github.com/flint-fyi/flint/pull/3743) [`4104141`](https://github.com/flint-fyi/flint/commit/410414102219774ae672c2b07f4015c8dd16af39) - Skip ignored subtrees such as `node_modules` and `.git` when setting up recursive directory watchers.

- [#3745](https://github.com/flint-fyi/flint/pull/3745) [`a2187b2`](https://github.com/flint-fyi/flint/commit/a2187b2afc98cbe65e899b53f633493543551fca) - Compute each file's line starts once when converting rule report positions instead of once per report.

## 0.30.0

### Minor Changes

- [#2766](https://github.com/flint-fyi/flint/pull/2766) [`3374e11`](https://github.com/flint-fyi/flint/commit/3374e115105d2ca9f9cbad33cd3af9b93b1d0929) - Adds a new `LintSession` class to track the relevant files after each change and only lint the ones that have updated inputs.
  Uses the session in `--watch` mode and rebuilds it when config or fileset changes require a fresh project view.
  Keeps files with global declarations marked in the cache, so editing one still relints everything after a fully cached run.

## 0.29.0

### Minor Changes

- [#3526](https://github.com/flint-fyi/flint/pull/3526) [`f5032e7`](https://github.com/flint-fyi/flint/commit/f5032e72ee57e42bd30561a5ba08bc674b89b001) - Move `createDiskBackedLinterHost` and `isFileSystemCaseSensitive` to a new `@flint.fyi/core/node` entry point, so the main entry no longer imports Node.js built-ins.
  Invalid-config errors no longer print a `Received:` line.

### Patch Changes

- [#3475](https://github.com/flint-fyi/flint/pull/3475) [`59363bf`](https://github.com/flint-fyi/flint/commit/59363bf3d0d4d14e42ab67905144ff5613e0b2a5) - Preserve global cache invalidation across cache-hit runs so changing a global declaration re-lints unrelated files.
  Rename the language cache-impact flag from `invalidatesCache` to `isGlobalDependency`.

- [#3582](https://github.com/flint-fyi/flint/pull/3582) [`a13eac8`](https://github.com/flint-fyi/flint/commit/a13eac87040f4034baf58f58cba7724e870c81d9) - Resolve language cache dependencies against the host's current directory instead of the process's current directory.
- Updated dependencies [[`3ff15cf`](https://github.com/flint-fyi/flint/commit/3ff15cf29201a838766dd14164b19909d9921589), [`6c67694`](https://github.com/flint-fyi/flint/commit/6c6769446362489d64d4351b7428bed783f79dab)]:
  - @flint.fyi/utils@0.17.0

## 0.28.0

### Minor Changes

- [#3400](https://github.com/flint-fyi/flint/pull/3400) [`2df6b52`](https://github.com/flint-fyi/flint/commit/2df6b526d4d503e1f2649a092486c7d540d8adda) - Allowed rule options to use any synchronous Standard Schema-compliant validators.

- [#3525](https://github.com/flint-fyi/flint/pull/3525) [`b492077`](https://github.com/flint-fyi/flint/commit/b49207771a419030c8564a90a468f8f82841f9db) - Require the `caseSensitive` option for `createVFSLinterHost` when no `baseHost` is given.

### Patch Changes

- [#3470](https://github.com/flint-fyi/flint/pull/3470) [`ac7c65d`](https://github.com/flint-fyi/flint/commit/ac7c65d0ca4500a7b38fb4fe0dbda600d99d0c39) - Use the host's current directory instead of `process.cwd()` for language report locations and file paths.

- [#3479](https://github.com/flint-fyi/flint/pull/3479) [`12ad54b`](https://github.com/flint-fyi/flint/commit/12ad54bb504f1c54d215f9b6041fe8a79c263faf) - Preserve empty report message arrays and other nested report data when writing the lint cache.

- [#3476](https://github.com/flint-fyi/flint/pull/3476) [`c049ab9`](https://github.com/flint-fyi/flint/commit/c049ab9a74c48b2a3c75c2aac26ca33b99a3d6a3) - Re-lint without applying fixes or reading cached results after the tenth fixing round so returned diagnostics and the final cache describe the final file contents.

- [#3533](https://github.com/flint-fyi/flint/pull/3533) [`663916f`](https://github.com/flint-fyi/flint/commit/663916fb3753c8157848fb0894c22cc2655bcf4f) - Export the package's `package.json`.

## 0.27.0

### Minor Changes

- [#3135](https://github.com/flint-fyi/flint/pull/3135) [`fb6ceba`](https://github.com/flint-fyi/flint/commit/fb6ceba45d56c32294e27afff078736ac8e12e07) - Add `withRepositoryRoot` to compose a known repository root onto a host, and use it so disk-backed rule testers resolve `getRepositoryRoot()`.

### Patch Changes

- [#3402](https://github.com/flint-fyi/flint/pull/3402) [`6a34cee`](https://github.com/flint-fyi/flint/commit/6a34cee256df6c575793bd9ab8b094ed06e0efe4) - Ignore empty fix arrays, including fixes entirely filtered out by source mapping, so they do not write unchanged source files, count files as changed, or trigger repeated fixing rounds.

- [#3254](https://github.com/flint-fyi/flint/pull/3254) [`a32109c`](https://github.com/flint-fyi/flint/commit/a32109c1ef55226efd1c05b853a9651c4d4ece6b) - Walk each file's AST once for all rules.

- [#3473](https://github.com/flint-fyi/flint/pull/3473) [`b071991`](https://github.com/flint-fyi/flint/commit/b0719910c991f7b4b986062ccb182d31722c9fe2) - Change the `from` property to `extends` on config definitions.

- [#3364](https://github.com/flint-fyi/flint/pull/3364) [`8950424`](https://github.com/flint-fyi/flint/commit/8950424bd54371e56344eff50f752aba1e5752a3) - Reject `pluginId` in the `about` passed to `RuleCreator.createRule`, since the creator already sets it.
  Adds `RuleCreatorAbout` and `PluginRuleAbout` types.

- [#3403](https://github.com/flint-fyi/flint/pull/3403) [`07f1ca7`](https://github.com/flint-fyi/flint/commit/07f1ca70461eff08d4bd096ca5d14f2f82dffc68) - Fall back to base-host timestamps for files absent from the VFS overlay, including disk-backed files.

- [#3406](https://github.com/flint-fyi/flint/pull/3406) [`f02543b`](https://github.com/flint-fyi/flint/commit/f02543b8a418ae793b1b0ead1542db899486e7aa) - Fix case-insensitive VFS directory deduplication and glob cwd containment while preserving display spelling and overlay precedence.

## 0.26.0

### Minor Changes

- [#2770](https://github.com/flint-fyi/flint/pull/2770) [`5b63f69`](https://github.com/flint-fyi/flint/commit/5b63f6901ff0d6cfabe4dbf61cb3f0333dc94602) - Add `withFileSystemWatcher` to allow using an editor's (or other processes') built-in file-system watcher rather than direct file-polling.

### Patch Changes

- [#3327](https://github.com/flint-fyi/flint/pull/3327) [`7d6522c`](https://github.com/flint-fyi/flint/commit/7d6522cf53a5c7f9cf7823cf255e1cbdfef511a3) - Update `@altano/repository-tools` to resolve an issue where `git` errors were leaking to console on `flint` runs.

## 0.25.0

### Minor Changes

- [#3168](https://github.com/flint-fyi/flint/pull/3168) [`5d98e15`](https://github.com/flint-fyi/flint/commit/5d98e15aa3aefbd3eaf6df6b4b9ead019a7d1c34) - Drop support for node versions <26.1.0.

### Patch Changes

- Updated dependencies [[`5d98e15`](https://github.com/flint-fyi/flint/commit/5d98e15aa3aefbd3eaf6df6b4b9ead019a7d1c34)]:
  - @flint.fyi/utils@0.16.0

## 0.24.0

### Minor Changes

- [#3118](https://github.com/flint-fyi/flint/pull/3118) [`c737600`](https://github.com/flint-fyi/flint/commit/c7376006022dc527a18e5ab433b81fb9687bdf20) - Begin bundling all package entry points.

### Patch Changes

- Updated dependencies [[`c737600`](https://github.com/flint-fyi/flint/commit/c7376006022dc527a18e5ab433b81fb9687bdf20)]:
  - @flint.fyi/utils@0.15.0

## 0.23.3

### Patch Changes

- [#2854](https://github.com/flint-fyi/flint/pull/2854) [`cbacb2b`](https://github.com/flint-fyi/flint/commit/cbacb2b3b73a8091fff37ebe56e373e89a309311) - Resolve nested `.gitignore` files with one matcher per directory.

## 0.23.2

### Patch Changes

- [#2993](https://github.com/flint-fyi/flint/pull/2993) [`08eaf06`](https://github.com/flint-fyi/flint/commit/08eaf06ea683b575afee056a76142823f0f5ff27) - Avoid writing stale cache data during fix loops.

## 0.23.1

### Patch Changes

- [#2840](https://github.com/flint-fyi/flint/pull/2840) [`56a5127`](https://github.com/flint-fyi/flint/commit/56a512773f6cae75f9f91135c9ac4a29291661c7) - Route file discovery and cache I/O through the linter host.

## 0.23.0

### Minor Changes

- [#2856](https://github.com/flint-fyi/flint/pull/2856) [`5ee9a84`](https://github.com/flint-fyi/flint/commit/5ee9a8413b7a47cad3569a7df185f6e5e198908f) - Add structured source metadata to language reports.

## 0.22.0

### Minor Changes

- 61076ad: Extract `findConfigFileName` and `configFileNameCandidates` from `@flint.fyi/cli` into `@flint.fyi/core` so the CLI, the upcoming LSP server, and other consumers can share a single implementation.

## 0.21.2

### Patch Changes

- 893df4b: fix(preset): add TS errors when preset is defined in types not used

## 0.21.1

### Patch Changes

- fe112e0: Support `disable-next-line` directives targeting the next code line, skipping intervening comments.

## 0.21.0

### Minor Changes

- 4fc0eef: Pass host to rules.
- 57fa268: Add optional character range to language reports.
- cb7e8a8: Change "diagnostics" nomenclature to "language reports".
  All external references to the term diagnostic or diagnostics are now using the term language report instead.

### Patch Changes

- dde886f: Incorrect line numbers for rules that report during teardown.
- 1539f14: Improve performance by a factor of 2.
- 0702aa2: Introduce Volar.js meta-language.
- d3f5d17: Use `pathKey` for cache dependency invalidation to preserve lint cache hits.

## 0.20.0

### Minor Changes

- e257ec4: Use `LinterHost` for linting.
- 4b32a64: Factor in plugin IDs for comment directives.
- fe76156: Add support for overriding default cache location.
- db34436: Unify language file factory methods using `LinterHost`.
- 442a3f4: Validate config rules on loading.
- 3eaea9e: Unused directive tracking and reporting.

### Patch Changes

- 4c99c11: Implement schema validation for cache data.
- b3a637a: Add `:exit` listeners to JSON, Markdown, and TypeScript.
- d612d50: Convert gitignore patterns to glob exclude patterns.
- f2f2c8b: Speed up teardowns.
- 5c64fbb: Preserve report url through cache serialization.
- 267fe8d: Support nested `.gitignore` files in filtering.
- 011fbf2: Normalize file dependencies to ensure cache hits.

## 0.19.0

### Minor Changes

- 6a5e553: feat(core): add RuleCreator class
- 3353692: feat: split languages into dedicated packages
- 3561386: feat(core): introduce `LinterHost`

### Patch Changes

- 2fb9715: feat(cli): dynamic data replacement in message

## 0.18.1

### Patch Changes

- ff52cb1: fix: filter out cached files when collecting metadata
- 602c75c: chore: rework packaging with tsdown
- Updated dependencies [9a8ecc1]
- Updated dependencies [602c75c]
  - @flint.fyi/utils@0.14.0

## 0.18.0

### Minor Changes

- 1d81a8f: fix!: move runPrettier to @flint/cli, add peer dependency on prettier to prevent skew-induced crashes

## 0.17.0

### Minor Changes

- 483ee56: feat(core): export getPositionOfColumnAndLine utility
  feat(ts): allow passing loose TS-based diagnostics to convertTypeScriptDiagnosticToLanguageFileDiagnostic
- 5e23e96: feat(core): add patching mechanism for `typescript.js` to allow creating TS program with non-TS files

### Patch Changes

- d99170f: fix: add missing ("phantom") dependencies to package.jsons
- 3617e4f: chore: pass services to rule visitors
- 3117eaf: feat: add optional async teardown() for rules
- Updated dependencies [d99170f]
  - @flint.fyi/utils@0.13.3

## 0.16.0

### Minor Changes

- 1bbae2e: feat(core): add `binarySearch` and `getLineAndColumnOfPosition` utilities

### Patch Changes

- 11abdff: fix(core): properly resolve `flint-disable-*` directives selection when comment has trailing whitespaces

## 0.15.2

### Patch Changes

- 5bca9c4: fix(core): make `Rule` type assignable to `AnyRule`

## 0.15.1

### Patch Changes

- 3d19082: fix: use 0-indexed column and line across codebase

## 0.15.0

### Minor Changes

- 7d0d873: add // flint-\* comment directives
- 79f15da: add --skip-diagnostics CLI flag

### Patch Changes

- b48f4a9: ignore empty gitignore lines

## 0.14.0

### Minor Changes

- aa0bdcb: add --cache-ignore

### Patch Changes

- 0473d6c: move omit-empty dependency from root to core

## 0.13.5

### Patch Changes

- 0b80834: allow rules to indicate dependencies
- 63b61e5: add --suggestions to CLI
- Updated dependencies [63b61e5]
  - @flint.fyi/utils@0.13.2

## 0.13.4

### Patch Changes

- a4b07b1: remove TypeScript properties from RuleContext
- 3c3bcae: combine config exclude and globs into files
- ec4a4ff: allow rules to be async

## 0.13.3

### Patch Changes

- 3ef4331: fix type errors passing rules to defineConfig

## 0.13.2

### Patch Changes

- 4904678: allow omitting globs for createPlugin

## 0.13.1

### Patch Changes

- 9909b48: add README.md
- Updated dependencies [9909b48]
  - @flint.fyi/utils@0.13.1

## 0.13.0

### Minor Changes

- 72ed00b: feat: split into a monorepo

### Patch Changes

- Updated dependencies [72ed00b]
  - @flint/utils@0.13.0
