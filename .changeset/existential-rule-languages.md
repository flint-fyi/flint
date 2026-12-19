---
"@flint.fyi/core": minor
"@flint.fyi/rule-tester": patch
"@flint.fyi/text-language": patch
"@flint.fyi/typescript-language": patch
"@flint.fyi/volar-language": patch
---

Removes `AnyLanguage`, `AnyLanguageFile`, and `AnyLanguageFileFactory`: each rule's `setup` returns an `addFileVisitors` bound to its language's node and service types, so the runner never handles erased types.
`LanguageFile` no longer exposes `services`, which only its language and that language's rules can read, and `Language.extendServices` creates views for rules that use services only some files provide.

Language authors also see these type changes:

- `LanguageFile.runFileVisitors` takes no arguments, because each rule adds its visitors to a file through `addFileVisitors`.
- `FileVisitorSubscription` is a `(node) => void` function instead of `{ services, visitor }`.
- `FileVisitors` is an object of `(node) => void` functions keyed by node name instead of `{ services, visitors }`.
- `GroupedFileVisitors`, `LanguageFile`, `LanguageFileBase`, `LanguageFileFactory`, and `SubscriptionsByName` no longer take a services type parameter.
