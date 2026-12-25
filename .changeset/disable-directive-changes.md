---
"@flint.fyi/core": minor
"@flint.fyi/yaml-language": minor
---

Adds an optional `createDisableDirectiveChanges` to language definitions and a `LintSession` method that calls it, for tools that insert `flint-disable-file` and `flint-disable-next-line` comments.
`createCommentDirectiveChanges` implements it for languages whose directives are comments, and the YAML language is the first to use it.
