---
"@flint.fyi/core": minor
"@flint.fyi/css-language": patch
"@flint.fyi/json-language": patch
"@flint.fyi/markdown-language": patch
"@flint.fyi/text-language": patch
"@flint.fyi/typescript-language": minor
"@flint.fyi/yaml-language": patch
---

Groups rule visitors in core, so each file's `runFileVisitors` receives subscriptions grouped by node name, and adds `getFileVisitorSubscriptions` for ASTs whose nodes are not named by `node.type`.
