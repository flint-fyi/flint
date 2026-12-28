---
"@flint.fyi/typescript-language": minor
---

Default `createRuleTesterTSConfig` to `module` and `moduleResolution` of `"nodenext"` instead of `moduleResolution` of `"bundler"`.
Test cases that import relative files need file extensions, and fixture packages under `node_modules` need a `package.json`.
