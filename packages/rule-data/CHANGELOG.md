# @flint.fyi/rule-data

## 0.6.1

### Patch Changes

- [#4423](https://github.com/flint-fyi/flint/pull/4423) [`c43e6e0`](https://github.com/flint-fyi/flint/commit/c43e6e0c0918b93c6a0ac04fc4de92ea70f3fa86) - Removed `ts/arrayFinds` because `ts/arrayFilteredFinds` already reports `.filter()[0]`.
  `ts/arrayFilteredFinds` is in the `stylistic` presets instead of `logical`, and fixes `.filter()[0]`, `.filter().at(0)`, and `.filter().shift()` to `.find()`.
  It suggests `.findLast()` only when the project's TypeScript `lib` includes it.
  Replace references to `arrayFinds` in your configuration with `arrayFilteredFinds`.

- [#4376](https://github.com/flint-fyi/flint/pull/4376) [`ad7dc44`](https://github.com/flint-fyi/flint/commit/ad7dc4433f1268fbcb95ef14bdea3dc01fbfdcec) - Added the `scopedNames` rule, which enforces that package names use a preferred or allowed npm scope.
- Updated dependencies [[`dd52989`](https://github.com/flint-fyi/flint/commit/dd52989c388d978a94cb1e715fee5881546801db), [`383c1d7`](https://github.com/flint-fyi/flint/commit/383c1d73f237196b28763743a6e44397c2ad3f66), [`a906a59`](https://github.com/flint-fyi/flint/commit/a906a59f8830674d4f7816d603355d155e28b934), [`9d82cf3`](https://github.com/flint-fyi/flint/commit/9d82cf37d0df7410455a24e4f9eb7350616446e7), [`5d6ec45`](https://github.com/flint-fyi/flint/commit/5d6ec457dcff19b02a930b18fbf61812c0094527)]:
  - @flint.fyi/core@0.33.0

## 0.6.0

### Minor Changes

- [#4128](https://github.com/flint-fyi/flint/pull/4128) [`882be81`](https://github.com/flint-fyi/flint/commit/882be81b552962e4baa633fa8e8361714e5ab920) - Replace `getRuleForPlugin` and `getRuleForPluginSafe` with `getRuleAbout` and `getRuleAboutSafe`, which return each rule's `about` data inlined at build time, so the package no longer depends on Flint plugins at runtime.

- [#4310](https://github.com/flint-fyi/flint/pull/4310) [`f4cdf59`](https://github.com/flint-fyi/flint/commit/f4cdf592cb8aab25947f28530b88b89d585dc486) - Move the `deletes`, `importedNamespaceDynamicAccesses`, `loopAwaits`, `loopFunctions`, and `spreadAccumulators` rules from `@flint.fyi/performance` into a new `ts.presets.performanceStrict` preset, replacing the standalone performance plugin.

### Patch Changes

- [#4344](https://github.com/flint-fyi/flint/pull/4344) [`006a132`](https://github.com/flint-fyi/flint/commit/006a132cb5cb18725bb4cde3bb14a9363315a148) - Use redirect-free documentation URLs for ESLint Plugin, Package JSON, Stylelint, typescript-eslint, Astro, and Svelte rule mappings.

- [#4283](https://github.com/flint-fyi/flint/pull/4283) [`816cbf3`](https://github.com/flint-fyi/flint/commit/816cbf33d33d0c3b89e389f70ccaf7fc34f18038) - Added a `hookDuplicates` rule, which reports duplicate lifecycle hooks in the same scope.

- [#4406](https://github.com/flint-fyi/flint/pull/4406) [`a6c11cb`](https://github.com/flint-fyi/flint/commit/a6c11cb00e505fd1ad09f469789113b565728aaa) - Added a `packageCollectionsOrder` rule, which enforces a consistent order for the entries of `package.json` collections such as `dependencies`, `keywords`, and `scripts`.

- [#4417](https://github.com/flint-fyi/flint/pull/4417) [`adeaec2`](https://github.com/flint-fyi/flint/commit/adeaec21f7a0eafad6ed3c1df067b9f31089b8ce) - Added a `packageJsonExportPresence` rule, which enforces that `exports` includes an entry for `./package.json`.
- Updated dependencies [[`0296522`](https://github.com/flint-fyi/flint/commit/0296522105ea64956eb5165f3d3d963f2f649967), [`9152680`](https://github.com/flint-fyi/flint/commit/9152680f02480173726484a7353234d824ce6955), [`496e0c3`](https://github.com/flint-fyi/flint/commit/496e0c3c403603716f1926a35b1f42be2b60143b), [`9c0e756`](https://github.com/flint-fyi/flint/commit/9c0e756d4e77a1841fce18b0f0077278fa9d5b96), [`4ef34fb`](https://github.com/flint-fyi/flint/commit/4ef34fb01f31c751eaa0f0e6092e5b0388fd44ed), [`a820cf6`](https://github.com/flint-fyi/flint/commit/a820cf64c391273ebbcf24ba86084c4376112988), [`59f3977`](https://github.com/flint-fyi/flint/commit/59f3977a45d6029f7f062fc667cbdfa4e6f56170), [`59f3977`](https://github.com/flint-fyi/flint/commit/59f3977a45d6029f7f062fc667cbdfa4e6f56170), [`bdbebdd`](https://github.com/flint-fyi/flint/commit/bdbebdde99626102dc2d72714137489f7fd2c593), [`e051faa`](https://github.com/flint-fyi/flint/commit/e051faac3a7b8733d9274993c1b0db2e0ca466f1), [`dfe6304`](https://github.com/flint-fyi/flint/commit/dfe6304abab5a9dc151ad383b8f182cc1c2e55e3), [`81f34c7`](https://github.com/flint-fyi/flint/commit/81f34c7f048b6b7b379c36eacc957b328099e09e)]:
  - @flint.fyi/core@0.32.0

## 0.5.10

### Patch Changes

- [#4205](https://github.com/flint-fyi/flint/pull/4205) [`0a3b574`](https://github.com/flint-fyi/flint/commit/0a3b5740f619a0879d7311ac8967d7da930f5c53) - Added 13 missing Oxlint rule mappings (`jest/padding-around-*`, `vitest/padding-around-*`, and `jsdoc/require-template-description`) to rule data.

- [#4124](https://github.com/flint-fyi/flint/pull/4124) [`3f9d66a`](https://github.com/flint-fyi/flint/commit/3f9d66a3f7ae78dd9203a360ad17013b7d30be2f) - Merge duplicate rule data entries that map the same upstream rules under different Flint names.

- [#4125](https://github.com/flint-fyi/flint/pull/4125) [`4208058`](https://github.com/flint-fyi/flint/commit/4208058a0e02ea6c542f0da0f8ff9d6d4371193a) - Removed `ts/staticMemberOnlyClasses` because `ts/extraneousClasses` already reports classes that only contain static members.
  Replace references to `staticMemberOnlyClasses` in your configuration with `extraneousClasses`, using its `allowStaticOnly` option to allow static-only classes.

- [#4121](https://github.com/flint-fyi/flint/pull/4121) [`54b791b`](https://github.com/flint-fyi/flint/commit/54b791bbd0da114172313ef44100ae06cd666b43) - List each implemented rule's base preset, matching the presets the rule is in.

- [#4121](https://github.com/flint-fyi/flint/pull/4121) [`54b791b`](https://github.com/flint-fyi/flint/commit/54b791bbd0da114172313ef44100ae06cd666b43) - Mark every implemented rule as implemented and add entries for rules that had none.
- Updated dependencies [[`7b5bf5e`](https://github.com/flint-fyi/flint/commit/7b5bf5e34968ede52cda0a70b9b2128ad8304284), [`51470d5`](https://github.com/flint-fyi/flint/commit/51470d59f103fd2c16dcd82674a7a03e0806ab6c), [`190bf4d`](https://github.com/flint-fyi/flint/commit/190bf4de2919977bc8b35521ff5163ee358b17ed), [`549da5c`](https://github.com/flint-fyi/flint/commit/549da5cd4e91b22508e81e5ff8a027cd0a547822), [`8d28f7a`](https://github.com/flint-fyi/flint/commit/8d28f7a661f2041801ddf46eee47c13339eccbc4), [`4208058`](https://github.com/flint-fyi/flint/commit/4208058a0e02ea6c542f0da0f8ff9d6d4371193a), [`8761c23`](https://github.com/flint-fyi/flint/commit/8761c23920c71f336fd576db5fa11fe2710c1907), [`b93894e`](https://github.com/flint-fyi/flint/commit/b93894e05e185503c4e6607f7b81eeb1051336f1), [`26a1ad8`](https://github.com/flint-fyi/flint/commit/26a1ad87cf99fa0f1620c8b6d370199199a9cae4), [`09705a7`](https://github.com/flint-fyi/flint/commit/09705a747c261809f78f0bc8eeaf1c65826faded), [`bc22568`](https://github.com/flint-fyi/flint/commit/bc22568fa50ead5a5e85fc796bf3d9b388b7c51f), [`03b134e`](https://github.com/flint-fyi/flint/commit/03b134eb2e234905e270d4748e8d94d32a8f2a54), [`2313ceb`](https://github.com/flint-fyi/flint/commit/2313cebc50f2732d3a7c5b3bb2d6959410ce2221)]:
  - @flint.fyi/ts@0.25.0
  - @flint.fyi/core@0.31.0

## 0.5.9

### Patch Changes

- [#4137](https://github.com/flint-fyi/flint/pull/4137) [`202b2fa`](https://github.com/flint-fyi/flint/commit/202b2fade8b064cf177aae1e3bbdb96bcf064eb6) - Add the missing `n/require-child-process-timeout` rule mapping.

- [#4100](https://github.com/flint-fyi/flint/pull/4100) [`2cba9a1`](https://github.com/flint-fyi/flint/commit/2cba9a1ea5e185fd371cfc09e278f10bed8150c6) - Add the missing `svelte/no-at-const-tags`, `svelte/no-bind-value-on-checkable-inputs`, `svelte/no-conflicting-module-names`, `svelte/no-nested-style-tag`, `svelte/prefer-attribute-interpolation` and `svelte/prefer-derived-over-derived-by` rule mappings.

- [#4092](https://github.com/flint-fyi/flint/pull/4092) [`0abe1e2`](https://github.com/flint-fyi/flint/commit/0abe1e23df5a971b622cfa82b28223b2b34456d9) - Add the missing `vitest/prefer-mock-return-shorthand`, `vitest/require-test-timeout` and `vitest/unbound-method` rule mappings.

- [#3964](https://github.com/flint-fyi/flint/pull/3964) [`624eab5`](https://github.com/flint-fyi/flint/commit/624eab5d49e0c175bdaf50e481c8deec4c78bb52) - Add the missing Biome rule mappings for the Biome rules added since the last rule data sync.

- [#4073](https://github.com/flint-fyi/flint/pull/4073) [`9d59f2c`](https://github.com/flint-fyi/flint/commit/9d59f2cb8e4beaf3a18edcc4e8bdcfaa3a8aa933) - Add missing Biome rule mappings for rules added since the last rule data sync.

- [#4098](https://github.com/flint-fyi/flint/pull/4098) [`5fc2831`](https://github.com/flint-fyi/flint/commit/5fc283173bf6c0cf3bd708d62d0595d645edc047) - Add missing Oxlint `typescript/no-unsafe-class-instance-assignment` rule mapping to rule data.

## 0.5.8

### Patch Changes

- [#3946](https://github.com/flint-fyi/flint/pull/3946) [`fbb0d78`](https://github.com/flint-fyi/flint/commit/fbb0d787a288fdd8b1960a278b9efbce2507bac0) - Add the missing Biome rule mappings for the Biome rules added since the last rule data sync.

- [#3978](https://github.com/flint-fyi/flint/pull/3978) [`935c436`](https://github.com/flint-fyi/flint/commit/935c43661b94e3fe4994b5eb3e35f10f7537ec55) - Add the missing `yml/max-len` mapping, as a skipped formatting rule.

## 0.5.7

### Patch Changes

- [#3900](https://github.com/flint-fyi/flint/pull/3900) [`798bfd0`](https://github.com/flint-fyi/flint/commit/798bfd010744ff9a1bd9b255e9839e28efe051bd) - Link Biome rule mappings to language-specific documentation pages.
  Use the Biome rule names `noUnusedInstantiation` and `useTailwindSortedClasses` without duplicate mapping entries.

- [#3904](https://github.com/flint-fyi/flint/pull/3904) [`c40882a`](https://github.com/flint-fyi/flint/commit/c40882ab4f66d38390d7057e3a133c241478f4ca) - Align rule catalog mappings with active ESLint, Oxlint, and Stylelint rules and documentation.
  Exclude deprecated Unicorn no-op rules from coverage reports.
- Updated dependencies [[`9778414`](https://github.com/flint-fyi/flint/commit/97784141ce4d5d7d10bd6e74412b966f0ad23099), [`03b7a1a`](https://github.com/flint-fyi/flint/commit/03b7a1ac6038cdf31598998dbfef9a3cd8319500)]:
  - @flint.fyi/browser@0.6.0
  - @flint.fyi/node@0.6.0

## 0.5.6

### Patch Changes

- [#3712](https://github.com/flint-fyi/flint/pull/3712) [`3169c3f`](https://github.com/flint-fyi/flint/commit/3169c3fd282f495fbab2b2f46bef70954d90a2cf) - Added missing YAML rule mappings for boolean keys and trailing spaces.

## 0.5.5

### Patch Changes

- [#3711](https://github.com/flint-fyi/flint/pull/3711) [`d22195c`](https://github.com/flint-fyi/flint/commit/d22195c9dc1db8bedf2391c0740a253bab8c8a6f) - Record the missing Node.js rules in the rule catalog.

- [#3650](https://github.com/flint-fyi/flint/pull/3650) [`0079050`](https://github.com/flint-fyi/flint/commit/007905056b05b28c3f12226a10b755e1ae4b76d2) - Added a `toHaveLengthMatchers` rule.

- [#3709](https://github.com/flint-fyi/flint/pull/3709) [`cd8c2bf`](https://github.com/flint-fyi/flint/commit/cd8c2bfc42e0501f1e1c0ab6652de8fd2e367afd) - Record Vue's native event shadowing rule in the rule catalog.
- Updated dependencies [[`3374e11`](https://github.com/flint-fyi/flint/commit/3374e115105d2ca9f9cbad33cd3af9b93b1d0929)]:
  - @flint.fyi/core@0.30.0

## 0.5.4

### Patch Changes

- [#3559](https://github.com/flint-fyi/flint/pull/3559) [`0631b5b`](https://github.com/flint-fyi/flint/commit/0631b5b676b1b93720f5aeb6ad8f09cd40a17cb8) - Added an initial Changesets plugin with `summaryCasing`, `summaryPunctuation`, and `summaryReadability` rules.

- [#3579](https://github.com/flint-fyi/flint/pull/3579) [`40bdb4b`](https://github.com/flint-fyi/flint/commit/40bdb4bf3a0b3eb945080d1c779ad791afb97fb3) - Added missing `package-json` data.
- Updated dependencies [[`59363bf`](https://github.com/flint-fyi/flint/commit/59363bf3d0d4d14e42ab67905144ff5613e0b2a5), [`0631b5b`](https://github.com/flint-fyi/flint/commit/0631b5b676b1b93720f5aeb6ad8f09cd40a17cb8), [`f5032e7`](https://github.com/flint-fyi/flint/commit/f5032e72ee57e42bd30561a5ba08bc674b89b001), [`a13eac8`](https://github.com/flint-fyi/flint/commit/a13eac87040f4034baf58f58cba7724e870c81d9)]:
  - @flint.fyi/core@0.29.0
  - @flint.fyi/changesets@0.1.0

## 0.5.3

### Patch Changes

- [#3523](https://github.com/flint-fyi/flint/pull/3523) [`7b37b92`](https://github.com/flint-fyi/flint/commit/7b37b92200a7455e1832ce92df6677092e51676e) - Removed `ts/nonOctalDecimalEscapes` because TypeScript already rejects non-octal decimal escapes in ordinary strings and untagged templates.
  Tagged templates permit these sequences and should not be reported.
  Remove explicit references to this rule from your configuration.

- [#3533](https://github.com/flint-fyi/flint/pull/3533) [`663916f`](https://github.com/flint-fyi/flint/commit/663916fb3753c8157848fb0894c22cc2655bcf4f) - Export the package's `package.json`.
- Updated dependencies [[`ac7c65d`](https://github.com/flint-fyi/flint/commit/ac7c65d0ca4500a7b38fb4fe0dbda600d99d0c39), [`12ad54b`](https://github.com/flint-fyi/flint/commit/12ad54bb504f1c54d215f9b6041fe8a79c263faf), [`c049ab9`](https://github.com/flint-fyi/flint/commit/c049ab9a74c48b2a3c75c2aac26ca33b99a3d6a3), [`7b37b92`](https://github.com/flint-fyi/flint/commit/7b37b92200a7455e1832ce92df6677092e51676e), [`663916f`](https://github.com/flint-fyi/flint/commit/663916fb3753c8157848fb0894c22cc2655bcf4f), [`2df6b52`](https://github.com/flint-fyi/flint/commit/2df6b526d4d503e1f2649a092486c7d540d8adda), [`b492077`](https://github.com/flint-fyi/flint/commit/b49207771a419030c8564a90a468f8f82841f9db)]:
  - @flint.fyi/core@0.28.0
  - @flint.fyi/ts@0.24.0

## 0.5.2

### Patch Changes

- Updated dependencies [[`6a34cee`](https://github.com/flint-fyi/flint/commit/6a34cee256df6c575793bd9ab8b094ed06e0efe4), [`a32109c`](https://github.com/flint-fyi/flint/commit/a32109c1ef55226efd1c05b853a9651c4d4ece6b), [`b071991`](https://github.com/flint-fyi/flint/commit/b0719910c991f7b4b986062ccb182d31722c9fe2), [`fb6ceba`](https://github.com/flint-fyi/flint/commit/fb6ceba45d56c32294e27afff078736ac8e12e07), [`8950424`](https://github.com/flint-fyi/flint/commit/8950424bd54371e56344eff50f752aba1e5752a3), [`07f1ca7`](https://github.com/flint-fyi/flint/commit/07f1ca70461eff08d4bd096ca5d14f2f82dffc68), [`f02543b`](https://github.com/flint-fyi/flint/commit/f02543b8a418ae793b1b0ead1542db899486e7aa)]:
  - @flint.fyi/core@0.27.0

## 0.5.1

### Patch Changes

- [#3125](https://github.com/flint-fyi/flint/pull/3125) [`9d60a92`](https://github.com/flint-fyi/flint/commit/9d60a925bdc5b8a70ddb99904066761a71f3d40a) - Added a `conditionalExpects` rule.

- [#3125](https://github.com/flint-fyi/flint/pull/3125) [`9d60a92`](https://github.com/flint-fyi/flint/commit/9d60a925bdc5b8a70ddb99904066761a71f3d40a) - Added `hooksBeforeTestCases` rule.
- Updated dependencies [[`7d6522c`](https://github.com/flint-fyi/flint/commit/7d6522cf53a5c7f9cf7823cf255e1cbdfef511a3), [`5b63f69`](https://github.com/flint-fyi/flint/commit/5b63f6901ff0d6cfabe4dbf61cb3f0333dc94602)]:
  - @flint.fyi/core@0.26.0

## 0.5.0

### Minor Changes

- [#3168](https://github.com/flint-fyi/flint/pull/3168) [`5d98e15`](https://github.com/flint-fyi/flint/commit/5d98e15aa3aefbd3eaf6df6b4b9ead019a7d1c34) - Drop support for node versions <26.1.0.

- [#3155](https://github.com/flint-fyi/flint/pull/3155) [`bd567bd`](https://github.com/flint-fyi/flint/commit/bd567bdb9283c5a531333ff56d59e13999d46455) - Renamed the `comparisons` package to `rule-data`.

### Patch Changes

- Updated dependencies [[`5d98e15`](https://github.com/flint-fyi/flint/commit/5d98e15aa3aefbd3eaf6df6b4b9ead019a7d1c34)]:
  - @flint.fyi/package-json@0.21.0
  - @flint.fyi/plugin-flint@0.8.0
  - @flint.fyi/performance@0.5.0
  - @flint.fyi/spelling@0.4.0
  - @flint.fyi/browser@0.5.0
  - @flint.fyi/vitest@0.4.0
  - @flint.fyi/astro@0.5.0
  - @flint.fyi/core@0.25.0
  - @flint.fyi/json@0.18.0
  - @flint.fyi/node@0.5.0
  - @flint.fyi/yaml@0.17.0
  - @flint.fyi/css@0.3.0
  - @flint.fyi/jsx@0.6.0
  - @flint.fyi/md@0.17.0
  - @flint.fyi/ts@0.23.0

## 0.4.0

### Minor Changes

- [#3118](https://github.com/flint-fyi/flint/pull/3118) [`c737600`](https://github.com/flint-fyi/flint/commit/c7376006022dc527a18e5ab433b81fb9687bdf20) - Begin bundling all package entry points.

### Patch Changes

- [#2795](https://github.com/flint-fyi/flint/pull/2795) [`712d902`](https://github.com/flint-fyi/flint/commit/712d9023e236719fb3ff128bb6c6a9b3ee3ade9c) - Add the `repositoryDirectoryValidity` rule.

- Updated dependencies [[`712d902`](https://github.com/flint-fyi/flint/commit/712d9023e236719fb3ff128bb6c6a9b3ee3ade9c), [`c737600`](https://github.com/flint-fyi/flint/commit/c7376006022dc527a18e5ab433b81fb9687bdf20), [`5cf1562`](https://github.com/flint-fyi/flint/commit/5cf15621bad3527b694a1a99bd35f464d00d5237)]:
  - @flint.fyi/package-json@0.20.0
  - @flint.fyi/plugin-flint@0.7.0
  - @flint.fyi/performance@0.4.0
  - @flint.fyi/spelling@0.3.0
  - @flint.fyi/browser@0.4.0
  - @flint.fyi/vitest@0.3.0
  - @flint.fyi/astro@0.4.0
  - @flint.fyi/core@0.24.0
  - @flint.fyi/json@0.17.0
  - @flint.fyi/node@0.4.0
  - @flint.fyi/yaml@0.16.0
  - @flint.fyi/css@0.2.0
  - @flint.fyi/jsx@0.5.0
  - @flint.fyi/md@0.16.0
  - @flint.fyi/ts@0.22.0

## 0.3.7

### Patch Changes

- Updated dependencies [[`1f71b3e`](https://github.com/flint-fyi/flint/commit/1f71b3ef2d31dbe39ff8c967887801912fb28573)]:
  - @flint.fyi/plugin-flint@0.6.0
  - @flint.fyi/performance@0.3.0
  - @flint.fyi/browser@0.3.0
  - @flint.fyi/vitest@0.2.0
  - @flint.fyi/astro@0.3.0
  - @flint.fyi/node@0.3.0
  - @flint.fyi/css@0.1.0
  - @flint.fyi/jsx@0.4.0
  - @flint.fyi/ts@0.21.0

## 0.3.6

### Patch Changes

- [#2816](https://github.com/flint-fyi/flint/pull/2816) [`08323ad`](https://github.com/flint-fyi/flint/commit/08323add35de3d836496be1d0ca2e702f58de0ca) - Added Biome rules.

- [#2970](https://github.com/flint-fyi/flint/pull/2970) [`dcd90d6`](https://github.com/flint-fyi/flint/commit/dcd90d66839a48170d7587fcfe68f75d6957da4a) - Added Oxlint rule coverage to comparison data and tests.

## 0.3.5

### Patch Changes

- [#2822](https://github.com/flint-fyi/flint/pull/2822) [`dad421e`](https://github.com/flint-fyi/flint/commit/dad421eae979c6d49cccc5bf40aca59791c98773) - Add CSS rule comparisons.

- [#2858](https://github.com/flint-fyi/flint/pull/2858) [`48fab32`](https://github.com/flint-fyi/flint/commit/48fab322ffd18e722f9c4a5c58d93f756c3f6b8e) - Add @eslint-react rules to comparison data.

- Updated dependencies [[`c953313`](https://github.com/flint-fyi/flint/commit/c9533135a4bcf39f9a2fed7a9f70c8a4ac13cf58), [`25712ea`](https://github.com/flint-fyi/flint/commit/25712ea8931cfaf9354a94cb3c0bdb6143c46962), [`6004702`](https://github.com/flint-fyi/flint/commit/6004702ed261879a894e6295a9ac5965198cc68a), [`5ee9a84`](https://github.com/flint-fyi/flint/commit/5ee9a8413b7a47cad3569a7df185f6e5e198908f), [`5c848a9`](https://github.com/flint-fyi/flint/commit/5c848a9a72ab2128bccfde8054b7d08bdc5cce95)]:
  - @flint.fyi/ts@0.20.0
  - @flint.fyi/core@0.23.0
  - @flint.fyi/css@0.0.2

## 0.3.4

### Patch Changes

- b007575: Add CSS language and plugin.
- c65a939: Fix mismatched implementation statuses.
- d4b17c7: Update data for the vitest plugin.
- ed1b0fc: Add missing `package-json` data and update eslint urls.
- 06f86d3: Add `peerDependenciesMetaRelationship` rule.
- Updated dependencies [b007575]
  - @flint.fyi/css@0.0.1

## 0.3.3

### Patch Changes

- 432d186: Add the `package-json/dependencyUniqueness` rule.
- c23b6a6: Added missing package-json rule entries.
- 320a8ee: Add the `publishConfigRedundancy` rule.

## 0.3.2

### Patch Changes

- 111f8ee: Added package-json/repositoryShorthand rule.
- c35722a: Ban duplicate Flint rules in comparisons data.
- 36d8bb1: Added package-json-validator@1.5.0 validity rules.
- 6f2a1b2: Added testCasesWithinDescribes rule.
- 8eed0f6: Added remaining \*Padding\* rules.
- 3eee30e: Added `afterAllPaddingLines` rule.

## 0.3.1

### Patch Changes

- 9cdc819: Added initial Vitest plugin with `nodeTestImports` rule.

## 0.3.0

### Minor Changes

- 07e1011: Remove the Sorting plugin and move the underlying rules to their corresponding language plugins.

### Patch Changes

- 6d013fe: Added direct validity rules.
- 94403c7: Added direct presence rules.
- fb59513: Update eslint-plugin-package-json owner to michaelfaith.
- 6d013fe: Add in missing already-present validator rules.

## 0.2.1

### Patch Changes

- a22b5b2: Mark three superseded rules as such.
- bc632d1: Remove `regexNamedCaptureGroups` and `regexUnicodeEscapes` from presets.
- bb3e1b2: Add `testCaseNameDuplicates` rule.
- 506602f: Change `untyped` preset name to `javascript`.
- bc65fe7: Remove `yamlKeys` from the Sorting plugin presets.
- 1915940: update package-json comparison data

## 0.2.0

### Minor Changes

- 3353692: feat: split languages into dedicated packages

### Patch Changes

- 56463f0: fix(comparisons): mark import/no-extraneous-dependencies as superseded by Knip

## 0.1.4

### Patch Changes

- 602c75c: chore: rework packaging with tsdown

## 0.1.3

### Patch Changes

- 0221e1e: fix(comparisons): mention missing non-deprecated builtin rules of ESLint

## 0.1.2

### Patch Changes

- d99170f: fix: add missing ("phantom") dependencies to package.jsons

## 0.1.1

### Patch Changes

- f251e68: fix(comparisons): mark imageAltRedundancy as not implementing

## 0.1.0

### Minor Changes

- d89c480: feat(comparisons): add eslint-plugin-eslint-plugin comparisons
- 479574c: feat(comparisons): add Markdownlint rules

## 0.0.3

### Patch Changes

- c421ea3: correct constructorReturns to be untyped preset
- c8bad31: feat: add JSX plugin with accessKeys rule

## 0.0.2

### Patch Changes

- 1397420: removed private: true from package.json

## 0.0.1

### Patch Changes

- 6415134: feat: implement debuggerStatements rule for TypeScript plugin
