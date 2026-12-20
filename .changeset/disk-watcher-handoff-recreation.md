---
"@flint.fyi/core": patch
---

Fix the disk-backed host missing a file's creation when it is recreated while its watcher switches from `fs.watch` to `fs.watchFile`.
