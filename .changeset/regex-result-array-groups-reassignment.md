---
"@flint.fyi/ts": patch
---

Fix `regexResultArrayGroups` crashing on `new RegExp("...")` and `RegExp("...")`, and stop it from using a named group from an earlier regular expression after the variable holding the match or the regular expression is reassigned.
