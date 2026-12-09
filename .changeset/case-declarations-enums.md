---
"@flint.fyi/ts": patch
---

Report `enum` declarations in `caseDeclarations`, since they also create a runtime binding shared by every clause of the `switch`.
