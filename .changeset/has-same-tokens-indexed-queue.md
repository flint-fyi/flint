---
"@flint.fyi/typescript-language": patch
---

Speed up `hasSameTokens` on wide expressions by reading its queues by index instead of shifting them.
