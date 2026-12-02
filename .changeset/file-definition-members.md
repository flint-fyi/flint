---
"@flint.fyi/core": minor
"@flint.fyi/css-language": patch
"@flint.fyi/json-language": patch
"@flint.fyi/markdown-language": patch
"@flint.fyi/text-language": patch
"@flint.fyi/typescript-language": patch
"@flint.fyi/volar-language": patch
"@flint.fyi/yaml-language": patch
---

Language file factories provide `runFileVisitors`, `getFileCacheImpacts`, and `getLanguageReports` on each file they create, instead of on the language definition.
