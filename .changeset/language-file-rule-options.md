---
"@flint.fyi/core": minor
"@flint.fyi/rule-tester": patch
---

Language files no longer expose their services: `runFileVisitors` takes each rule's options and visitors, and `createLanguage` merges the options into the file's services. `LanguageFile` and `LanguageFileFactory` lose their services type parameter, and `AnyLanguageFile`, `AnyLanguageFileFactory`, and `LanguageFileMembers` are removed.
