---
"@flint.fyi/package-json": minor
---

Default the `ignorePrivate` option to `true` for `bugsPresence`, `exportsPresence`, `filesPresence`, `homepagePresence`, `keywordsPresence`, `publishConfigPresence`, `repositoryPresence`, and `sideEffectsPresence`, matching eslint-plugin-package-json, so packages with `"private": true` no longer need publishing metadata.
Set `ignorePrivate: false` to keep requiring these properties in private packages.
