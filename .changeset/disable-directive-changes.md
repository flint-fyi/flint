---
"@flint.fyi/core": minor
"@flint.fyi/yaml-language": minor
---

Adds an optional `includeDisableDirectives` setting to `LintSession.lintFiles` and `LintSession.lintChangedFiles`.
When enabled, supported languages use the parsed file to provide independent `file` and `nextLine` edits on `FileReport.disableDirectives`.
`nextLine` targets the line where the report starts.
Use `file` for problems that stay at the start of the file when a comment is inserted, such as an incorrect file extension.
YAML supports inserting and extending `flint-disable-file` and `flint-disable-next-line` comments.
