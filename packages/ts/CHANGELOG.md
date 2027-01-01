# @flint/ts

## 0.27.0

### Minor Changes

- [#4423](https://github.com/flint-fyi/flint/pull/4423) [`c43e6e0`](https://github.com/flint-fyi/flint/commit/c43e6e0c0918b93c6a0ac04fc4de92ea70f3fa86) - Removed `ts/arrayFinds` because `ts/arrayFilteredFinds` already reports `.filter()[0]`.
  `ts/arrayFilteredFinds` is in the `stylistic` presets instead of `logical`, and fixes `.filter()[0]`, `.filter().at(0)`, and `.filter().shift()` to `.find()`.
  It suggests `.findLast()` only when the project's TypeScript `lib` includes it.
  Replace references to `arrayFinds` in your configuration with `arrayFilteredFinds`.

### Patch Changes

- [#4342](https://github.com/flint-fyi/flint/pull/4342) [`261af81`](https://github.com/flint-fyi/flint/commit/261af8189a517beedcd7f949b394b217c559050a) - Insert semicolons in the `arrayConstructors`, `debuggerStatements`, `nonNullAssertionPlacement`, `nonNullableTypeAssertions`, and `unnecessaryCatches` changes when automatic semicolon insertion would otherwise join the result with the neighboring statement.

- [#4342](https://github.com/flint-fyi/flint/pull/4342) [`261af81`](https://github.com/flint-fyi/flint/commit/261af8189a517beedcd7f949b394b217c559050a) - Report `enum` declarations in `caseDeclarations`, since they also create a runtime binding shared by every clause of the `switch`.

- [#4342](https://github.com/flint-fyi/flint/pull/4342) [`261af81`](https://github.com/flint-fyi/flint/commit/261af8189a517beedcd7f949b394b217c559050a) - Parenthesize every expression that binds more loosely than a member access in the `nonNullableTypeAssertions` fix, such as a nested `as` expression.
- Updated dependencies [[`dd52989`](https://github.com/flint-fyi/flint/commit/dd52989c388d978a94cb1e715fee5881546801db), [`383c1d7`](https://github.com/flint-fyi/flint/commit/383c1d73f237196b28763743a6e44397c2ad3f66), [`a906a59`](https://github.com/flint-fyi/flint/commit/a906a59f8830674d4f7816d603355d155e28b934), [`9d82cf3`](https://github.com/flint-fyi/flint/commit/9d82cf37d0df7410455a24e4f9eb7350616446e7), [`5d6ec45`](https://github.com/flint-fyi/flint/commit/5d6ec457dcff19b02a930b18fbf61812c0094527)]:
  - @flint.fyi/core@0.33.0

## 0.26.0

### Minor Changes

- [#4358](https://github.com/flint-fyi/flint/pull/4358) [`2f00bad`](https://github.com/flint-fyi/flint/commit/2f00bad259fd9721d05dffaa5471811f9c071bb6) - Default `namespaceDeclarations`'s `allowDefinitionFiles` option to `true`, matching typescript-eslint's `no-namespace`, so namespaces in `.d.ts` files such as SvelteKit's `declare namespace App` are no longer reported.
  Set `allowDefinitionFiles: false` to keep reporting them.

- [#4310](https://github.com/flint-fyi/flint/pull/4310) [`f4cdf59`](https://github.com/flint-fyi/flint/commit/f4cdf592cb8aab25947f28530b88b89d585dc486) - Move the `deletes`, `importedNamespaceDynamicAccesses`, `loopAwaits`, `loopFunctions`, and `spreadAccumulators` rules from `@flint.fyi/performance` into a new `ts.presets.performanceStrict` preset, replacing the standalone performance plugin.

### Patch Changes

- [#4360](https://github.com/flint-fyi/flint/pull/4360) [`47b0985`](https://github.com/flint-fyi/flint/commit/47b0985211a51aa5bea69b76652a8cc9f88d3d37) - Only treat `&&` and `||` operands as being in a boolean context when the logical expression itself is in a boolean context, so `unnecessaryBooleanCasts` and `regexTestMethods` no longer report or fix values such as `const value = !!a || b;`.

- [#3506](https://github.com/flint-fyi/flint/pull/3506) [`bdcdd70`](https://github.com/flint-fyi/flint/commit/bdcdd70e0edaef80d43e44bbef4cce5721c72fe3) - `deprecated` no longer checks the name in `export * as name from "..."`, the same as `import * as name`.
  Re-exporting a deprecated module that way is no longer reported, but references to the re-exported name such as `name.value` still are.

- [#3505](https://github.com/flint-fyi/flint/pull/3505) [`7803a2f`](https://github.com/flint-fyi/flint/commit/7803a2f8e468b98749750d70baf82ae578a1bb34) - Sped up `deprecated` by remembering each symbol's deprecation status within a lint run.

- [#4359](https://github.com/flint-fyi/flint/pull/4359) [`2fc99fa`](https://github.com/flint-fyi/flint/commit/2fc99fa9743a3ee679aeeb471cf4ab5241f5f2c9) - Fix `emptyFunctions` reporting empty constructors that declare parameter properties, such as `constructor(private readonly name: string) {}`.

- [#4184](https://github.com/flint-fyi/flint/pull/4184) [`0e8f81e`](https://github.com/flint-fyi/flint/commit/0e8f81ee01cb147b98cab00cb2f96d624a93d3a8) - Fix `regexCharacterClasses` fixes producing invalid regular expressions by escaping `&` in `v` flag character classes and not escaping reserved double punctuators without the `v` flag.

- [#4373](https://github.com/flint-fyi/flint/pull/4373) [`6ddefe9`](https://github.com/flint-fyi/flint/commit/6ddefe9391ecbfd97129959e702848d6122456fe) - Respect JSDoc type assertions such as `/** @type {any} */ (match)[1]` in `regexResultArrayGroups`.

- [#4181](https://github.com/flint-fyi/flint/pull/4181) [`e9cd5cd`](https://github.com/flint-fyi/flint/commit/e9cd5cddeaaaaa0eb644c948f734adc09bb09633) - Fixed `ts/regexResultArrayGroups` fixes to produce `.groups!.name` so the fixed code type-checks when `groups` is possibly `undefined`.
  In JavaScript files, the rule suggests `.groups.name` instead of fixing it.

- [#4183](https://github.com/flint-fyi/flint/pull/4183) [`c2e44aa`](https://github.com/flint-fyi/flint/commit/c2e44aaf724356a2edf7b7dea4af07bfc3d9cdce) - Fix `enumInitializers` suggestions producing invalid code: `assignStringValue` is no longer offered when a later member has no initializer, and string-literal member names are no longer double-quoted.

- [#4363](https://github.com/flint-fyi/flint/pull/4363) [`52d1129`](https://github.com/flint-fyi/flint/commit/52d1129795912a58fbd345eea8cc20041c526a30) - Speed up `typeImports` by looking up imported names in a map instead of scanning every import for each identifier.

- [#3504](https://github.com/flint-fyi/flint/pull/3504) [`4dd31ce`](https://github.com/flint-fyi/flint/commit/4dd31cee8dca4e26a1c9dd99a337365bb777d60e) - Sped up `typeImports` by skipping the search for references in files that have no imports to check.
- Updated dependencies [[`0296522`](https://github.com/flint-fyi/flint/commit/0296522105ea64956eb5165f3d3d963f2f649967), [`9152680`](https://github.com/flint-fyi/flint/commit/9152680f02480173726484a7353234d824ce6955), [`496e0c3`](https://github.com/flint-fyi/flint/commit/496e0c3c403603716f1926a35b1f42be2b60143b), [`9c0e756`](https://github.com/flint-fyi/flint/commit/9c0e756d4e77a1841fce18b0f0077278fa9d5b96), [`4ef34fb`](https://github.com/flint-fyi/flint/commit/4ef34fb01f31c751eaa0f0e6092e5b0388fd44ed), [`a820cf6`](https://github.com/flint-fyi/flint/commit/a820cf64c391273ebbcf24ba86084c4376112988), [`59f3977`](https://github.com/flint-fyi/flint/commit/59f3977a45d6029f7f062fc667cbdfa4e6f56170), [`59f3977`](https://github.com/flint-fyi/flint/commit/59f3977a45d6029f7f062fc667cbdfa4e6f56170), [`23843e6`](https://github.com/flint-fyi/flint/commit/23843e6c9261601e9485ff9c4acd045838ad0434), [`bdbebdd`](https://github.com/flint-fyi/flint/commit/bdbebdde99626102dc2d72714137489f7fd2c593), [`e051faa`](https://github.com/flint-fyi/flint/commit/e051faac3a7b8733d9274993c1b0db2e0ca466f1), [`59f3977`](https://github.com/flint-fyi/flint/commit/59f3977a45d6029f7f062fc667cbdfa4e6f56170), [`dfe6304`](https://github.com/flint-fyi/flint/commit/dfe6304abab5a9dc151ad383b8f182cc1c2e55e3), [`81f34c7`](https://github.com/flint-fyi/flint/commit/81f34c7f048b6b7b379c36eacc957b328099e09e)]:
  - @flint.fyi/core@0.32.0
  - @flint.fyi/typescript-language@0.23.0
  - @flint.fyi/utils@0.18.0

## 0.25.0

### Minor Changes

- [#4125](https://github.com/flint-fyi/flint/pull/4125) [`4208058`](https://github.com/flint-fyi/flint/commit/4208058a0e02ea6c542f0da0f8ff9d6d4371193a) - Removed `ts/staticMemberOnlyClasses` because `ts/extraneousClasses` already reports classes that only contain static members.
  Replace references to `staticMemberOnlyClasses` in your configuration with `extraneousClasses`, using its `allowStaticOnly` option to allow static-only classes.

### Patch Changes

- [#4182](https://github.com/flint-fyi/flint/pull/4182) [`7b5bf5e`](https://github.com/flint-fyi/flint/commit/7b5bf5e34968ede52cda0a70b9b2128ad8304284) - Fix `constructorGenericCalls` autofix leaving a bare generic type annotation, such as `const value: Map = new Map<string, number>();`, by removing the type annotation.

- [#4166](https://github.com/flint-fyi/flint/pull/4166) [`8d28f7a`](https://github.com/flint-fyi/flint/commit/8d28f7a661f2041801ddf46eee47c13339eccbc4) - Only report identifiers in `globalAssignments`, so property assignments on globals such as `document.cookie = "a=b"` are no longer reported.

- [#4117](https://github.com/flint-fyi/flint/pull/4117) [`09705a7`](https://github.com/flint-fyi/flint/commit/09705a747c261809f78f0bc8eeaf1c65826faded) - Include every `logical` and `stylistic` rule in its `logicalStrict` and `stylisticStrict` preset.

- [#4165](https://github.com/flint-fyi/flint/pull/4165) [`bc22568`](https://github.com/flint-fyi/flint/commit/bc22568fa50ead5a5e85fc796bf3d9b388b7c51f) - Fix `unassignedVariables` reporting `let` and `var` variables declared in `for...of` and `for...in` loop heads.

- [#4070](https://github.com/flint-fyi/flint/pull/4070) [`03b134e`](https://github.com/flint-fyi/flint/commit/03b134eb2e234905e270d4748e8d94d32a8f2a54) - Make the `unnecessaryCatches` fix unwrap a `try` block that has no `finally` instead of leaving an invalid `try` without `catch` or `finally`.
- Updated dependencies [[`51470d5`](https://github.com/flint-fyi/flint/commit/51470d59f103fd2c16dcd82674a7a03e0806ab6c), [`190bf4d`](https://github.com/flint-fyi/flint/commit/190bf4de2919977bc8b35521ff5163ee358b17ed), [`549da5c`](https://github.com/flint-fyi/flint/commit/549da5cd4e91b22508e81e5ff8a027cd0a547822), [`8761c23`](https://github.com/flint-fyi/flint/commit/8761c23920c71f336fd576db5fa11fe2710c1907), [`b93894e`](https://github.com/flint-fyi/flint/commit/b93894e05e185503c4e6607f7b81eeb1051336f1), [`26a1ad8`](https://github.com/flint-fyi/flint/commit/26a1ad87cf99fa0f1620c8b6d370199199a9cae4), [`dcc0412`](https://github.com/flint-fyi/flint/commit/dcc041275f233317d3b37cc98f2b77f4eda102e5), [`d68aa29`](https://github.com/flint-fyi/flint/commit/d68aa29753d211c8ebcb7f15eab38d0f5b58c097), [`2f885e7`](https://github.com/flint-fyi/flint/commit/2f885e7aa7fc8575638fd89a46afd7540eb7bbc2), [`2313ceb`](https://github.com/flint-fyi/flint/commit/2313cebc50f2732d3a7c5b3bb2d6959410ce2221)]:
  - @flint.fyi/core@0.31.0
  - @flint.fyi/typescript-language@0.22.0

## 0.24.3

### Patch Changes

- [#3975](https://github.com/flint-fyi/flint/pull/3975) [`9e29332`](https://github.com/flint-fyi/flint/commit/9e29332f846227b662bca0964310ee25fa5aa726) - Links rule docs URLs to their canonical trailing-slash form so they no longer redirect.

- [#4013](https://github.com/flint-fyi/flint/pull/4013) [`489f33a`](https://github.com/flint-fyi/flint/commit/489f33aceac174fbb0031e51636c11c1da001f36) - Creates the `regexGraphemeStringLiterals` grapheme segmenter on first use instead of on import, speeding up loading the plugin.

## 0.24.2

### Patch Changes

- Updated dependencies [[`3374e11`](https://github.com/flint-fyi/flint/commit/3374e115105d2ca9f9cbad33cd3af9b93b1d0929)]:
  - @flint.fyi/core@0.30.0

## 0.24.1

### Patch Changes

- Updated dependencies [[`3ff15cf`](https://github.com/flint-fyi/flint/commit/3ff15cf29201a838766dd14164b19909d9921589), [`59363bf`](https://github.com/flint-fyi/flint/commit/59363bf3d0d4d14e42ab67905144ff5613e0b2a5), [`f5032e7`](https://github.com/flint-fyi/flint/commit/f5032e72ee57e42bd30561a5ba08bc674b89b001), [`a13eac8`](https://github.com/flint-fyi/flint/commit/a13eac87040f4034baf58f58cba7724e870c81d9), [`6c67694`](https://github.com/flint-fyi/flint/commit/6c6769446362489d64d4351b7428bed783f79dab)]:
  - @flint.fyi/utils@0.17.0
  - @flint.fyi/core@0.29.0

## 0.24.0

### Minor Changes

- [#3523](https://github.com/flint-fyi/flint/pull/3523) [`7b37b92`](https://github.com/flint-fyi/flint/commit/7b37b92200a7455e1832ce92df6677092e51676e) - Removed `ts/nonOctalDecimalEscapes` because TypeScript already rejects non-octal decimal escapes in ordinary strings and untagged templates.
  Tagged templates permit these sequences and should not be reported.
  Remove explicit references to this rule from your configuration.

### Patch Changes

- [#3533](https://github.com/flint-fyi/flint/pull/3533) [`663916f`](https://github.com/flint-fyi/flint/commit/663916fb3753c8157848fb0894c22cc2655bcf4f) - Export the package's `package.json`.
- Updated dependencies [[`ac7c65d`](https://github.com/flint-fyi/flint/commit/ac7c65d0ca4500a7b38fb4fe0dbda600d99d0c39), [`12ad54b`](https://github.com/flint-fyi/flint/commit/12ad54bb504f1c54d215f9b6041fe8a79c263faf), [`c049ab9`](https://github.com/flint-fyi/flint/commit/c049ab9a74c48b2a3c75c2aac26ca33b99a3d6a3), [`663916f`](https://github.com/flint-fyi/flint/commit/663916fb3753c8157848fb0894c22cc2655bcf4f), [`2df6b52`](https://github.com/flint-fyi/flint/commit/2df6b526d4d503e1f2649a092486c7d540d8adda), [`b492077`](https://github.com/flint-fyi/flint/commit/b49207771a419030c8564a90a468f8f82841f9db)]:
  - @flint.fyi/core@0.28.0

## 0.23.3

### Patch Changes

- Updated dependencies [[`9372aeb`](https://github.com/flint-fyi/flint/commit/9372aeb77826b628a7d6d6013786bcbb85fd5a4b), [`6a34cee`](https://github.com/flint-fyi/flint/commit/6a34cee256df6c575793bd9ab8b094ed06e0efe4), [`a32109c`](https://github.com/flint-fyi/flint/commit/a32109c1ef55226efd1c05b853a9651c4d4ece6b), [`b071991`](https://github.com/flint-fyi/flint/commit/b0719910c991f7b4b986062ccb182d31722c9fe2), [`fb6ceba`](https://github.com/flint-fyi/flint/commit/fb6ceba45d56c32294e27afff078736ac8e12e07), [`8950424`](https://github.com/flint-fyi/flint/commit/8950424bd54371e56344eff50f752aba1e5752a3), [`07f1ca7`](https://github.com/flint-fyi/flint/commit/07f1ca70461eff08d4bd096ca5d14f2f82dffc68), [`f02543b`](https://github.com/flint-fyi/flint/commit/f02543b8a418ae793b1b0ead1542db899486e7aa)]:
  - @flint.fyi/typescript-language@0.21.0
  - @flint.fyi/core@0.27.0

## 0.23.2

### Patch Changes

- Updated dependencies [[`7d6522c`](https://github.com/flint-fyi/flint/commit/7d6522cf53a5c7f9cf7823cf255e1cbdfef511a3), [`5b63f69`](https://github.com/flint-fyi/flint/commit/5b63f6901ff0d6cfabe4dbf61cb3f0333dc94602)]:
  - @flint.fyi/core@0.26.0

## 0.23.1

### Patch Changes

- [#3242](https://github.com/flint-fyi/flint/pull/3242) [`84c5f15`](https://github.com/flint-fyi/flint/commit/84c5f154162efde80ceeb3ccb80d0c435d52d28b) - Ensure `typeImports` properly detects references from shorthand property assignment identifiers.

## 0.23.0

### Minor Changes

- [#3168](https://github.com/flint-fyi/flint/pull/3168) [`5d98e15`](https://github.com/flint-fyi/flint/commit/5d98e15aa3aefbd3eaf6df6b4b9ead019a7d1c34) - Drop support for node versions <26.1.0.

### Patch Changes

- Updated dependencies [[`5d98e15`](https://github.com/flint-fyi/flint/commit/5d98e15aa3aefbd3eaf6df6b4b9ead019a7d1c34), [`3f8e15d`](https://github.com/flint-fyi/flint/commit/3f8e15d092d0177bcbf0de75718a075bf5fb4c21)]:
  - @flint.fyi/typescript-language@0.20.0
  - @flint.fyi/utils@0.16.0
  - @flint.fyi/core@0.25.0

## 0.22.0

### Minor Changes

- [#3118](https://github.com/flint-fyi/flint/pull/3118) [`c737600`](https://github.com/flint-fyi/flint/commit/c7376006022dc527a18e5ab433b81fb9687bdf20) - Begin bundling all package entry points.

- [#3138](https://github.com/flint-fyi/flint/pull/3138) [`5cf1562`](https://github.com/flint-fyi/flint/commit/5cf15621bad3527b694a1a99bd35f464d00d5237) - Moved `typeImports` from the `stylistic` config to the `logicalStrict` config.

### Patch Changes

- Updated dependencies [[`c737600`](https://github.com/flint-fyi/flint/commit/c7376006022dc527a18e5ab433b81fb9687bdf20)]:
  - @flint.fyi/typescript-language@0.19.0
  - @flint.fyi/utils@0.15.0
  - @flint.fyi/core@0.24.0

## 0.21.0

### Minor Changes

- [#3064](https://github.com/flint-fyi/flint/pull/3064) [`1f71b3e`](https://github.com/flint-fyi/flint/commit/1f71b3ef2d31dbe39ff8c967887801912fb28573) - Removed support for TypeScript 5.

## 0.20.0

### Minor Changes

- [#2196](https://github.com/flint-fyi/flint/pull/2196) [`c953313`](https://github.com/flint-fyi/flint/commit/c9533135a4bcf39f9a2fed7a9f70c8a4ac13cf58) - Add `restrictedImports` rule.

### Patch Changes

- [#2918](https://github.com/flint-fyi/flint/pull/2918) [`25712ea`](https://github.com/flint-fyi/flint/commit/25712ea8931cfaf9354a94cb3c0bdb6143c46962) - Fix the `nullishCoalescingOperators` `if` statement assignment autofix to skip cases where the nullish check expression differs from the assignment target.

- [#2902](https://github.com/flint-fyi/flint/pull/2902) [`6004702`](https://github.com/flint-fyi/flint/commit/6004702ed261879a894e6295a9ac5965198cc68a) - Fix the `nullishCoalescingOperators` autofix for `if` statement assignments to produce `??=` instead of a no-op `??` expression.

- [#2859](https://github.com/flint-fyi/flint/pull/2859) [`5c848a9`](https://github.com/flint-fyi/flint/commit/5c848a9a72ab2128bccfde8054b7d08bdc5cce95) - `asyncFunctionAwaits` no longer incorrectly flags arrow functions with expression bodies; e.g. `async () => await loadData()` is now correctly recognized as containing an `await`.

- Updated dependencies [[`5ee9a84`](https://github.com/flint-fyi/flint/commit/5ee9a8413b7a47cad3569a7df185f6e5e198908f)]:
  - @flint.fyi/core@0.23.0

## 0.19.1

### Patch Changes

- Updated dependencies [61076ad]
  - @flint.fyi/core@0.22.0

## 0.19.0

### Minor Changes

- 97adb66: Added requireImports rule.

## 0.18.1

### Patch Changes

- c3de2bb: Ignore intrinsic error types in `anyAssignments` rule.

## 0.18.0

### Minor Changes

- dce37c5: Add rules equalityOperators and nullishCheckStyle

### Patch Changes

- 61d1fdf: Add auto-fixer for regexIgnoreCaseFlags rule.
- ea6be9e: Enhance error handling by preventing undefined throws.
- ced10a1: Report TypeScript intrinsic error types separately from `any`.
- e2c96c6: Avoid reporting potentially-empty regex capturing groups.
- Updated dependencies [4fc0eef]
- Updated dependencies [57fa268]
- Updated dependencies [dde886f]
- Updated dependencies [1539f14]
- Updated dependencies [0702aa2]
- Updated dependencies [cb7e8a8]
- Updated dependencies [d3f5d17]
  - @flint.fyi/core@0.21.0
  - @flint.fyi/typescript-language@0.18.0

## 0.17.0

### Minor Changes

- b0c6505: Add `javascript` and `typescript` file selectors, and add missing `cts` and `mts` extensions to `all`.
- 506602f: Change `untyped` preset name to `javascript`.

### Patch Changes

- c723008: Switch `octalEscapes` to javascript.
- b6609d7: Use better ternary handling in `nullishCoalescingOperators`.
- bc632d1: Remove `regexNamedCaptureGroups` and `regexUnicodeEscapes` from presets.
- 7403874: Also validate output when testing rules.
- 65f983c: Fix assorted bugs in regex rules.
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
  - @flint.fyi/typescript-language@0.17.0

## 0.16.0

### Minor Changes

- 3353692: feat: split languages into dedicated packages

### Patch Changes

- 6a5e553: feat(core): add RuleCreator class
- Updated dependencies [6a5e553]
- Updated dependencies [2fb9715]
- Updated dependencies [3353692]
- Updated dependencies [3561386]
  - @flint.fyi/core@0.19.0
  - @flint.fyi/typescript-language@0.16.0

## 0.15.1

### Patch Changes

- f1a6f9e: fix: support dynamic and type imports in reference collection
- 602c75c: chore: rework packaging with tsdown
- Updated dependencies [ff52cb1]
- Updated dependencies [602c75c]
  - @flint.fyi/core@0.18.1

## 0.15.0

### Minor Changes

- 483ee56: feat(core): export getPositionOfColumnAndLine utility
  feat(ts): allow passing loose TS-based diagnostics to convertTypeScriptDiagnosticToLanguageFileDiagnostic
- 59a78c0: feat(ts): export reusable TS-based language preparation util
- 618f259: feat(ts): decouple parsing and extracion of `// flint-*` directives in TS files
- 52f8cc4: feat(ts): export cache impact collection and TS diangostic conversion utils
- 46f2d0e: feat(ts): \[withStatements\] add rule

### Patch Changes

- d99170f: fix: add missing ("phantom") dependencies to package.jsons
- 3617e4f: chore: pass services to rule visitors
- 3117eaf: feat: add optional async teardown() for rules
- Updated dependencies [483ee56]
- Updated dependencies [d99170f]
- Updated dependencies [3617e4f]
- Updated dependencies [f37f0d0]
- Updated dependencies [5e23e96]
- Updated dependencies [3117eaf]
  - @flint.fyi/core@0.17.0
  - @flint.fyi/rule-tester@0.15.0

## 0.14.6

### Patch Changes

- b789918: fix(ts): [forDirections] allow multi-part conditions
- Updated dependencies [1bbae2e]
- Updated dependencies [11abdff]
  - @flint.fyi/core@0.16.0

## 0.14.5

### Patch Changes

- 7e21021: fix(ts): [chainedAssignments] allow non-assignment right-side operators

## 0.14.4

### Patch Changes

- 158b542: expose \`program\` in TS rules context
- Updated dependencies [3d19082]
- Updated dependencies [a3f9043]
  - @flint.fyi/core@0.15.1
  - @flint.fyi/rule-tester@0.14.2

## 0.14.3

### Patch Changes

- 9b6b884: added browser plugin with alerts rule
- c8bad31: feat: add JSX plugin with accessKeys rule

## 0.14.2

### Patch Changes

- 6415134: feat: implement debuggerStatements rule for TypeScript plugin
- Updated dependencies [b58d145]
  - @flint.fyi/rule-tester@0.14.1

## 0.14.1

### Patch Changes

- 27280d3: use first names for ts.SyntaxKind visitors, not aliases

## 0.14.0

### Minor Changes

- 7d0d873: add // flint-\* comment directives

### Patch Changes

- Updated dependencies [b48f4a9]
- Updated dependencies [7d0d873]
- Updated dependencies [79f15da]
  - @flint.fyi/core@0.15.0
  - @flint.fyi/rule-tester@0.14.0

## 0.13.2

### Patch Changes

- 0b80834: allow rules to indicate dependencies
- Updated dependencies [0b80834]
- Updated dependencies [63b61e5]
  - @flint.fyi/core@0.13.5

## 0.13.1

### Patch Changes

- 9909b48: add README.md
- Updated dependencies [9909b48]
  - @flint.fyi/core@0.13.1
  - @flint.fyi/rule-tester@0.13.1

## 0.13.0

### Minor Changes

- 72ed00b: feat: split into a monorepo

### Patch Changes

- Updated dependencies [72ed00b]
  - @flint/rule-tester@0.13.0
  - @flint/core@0.13.0
