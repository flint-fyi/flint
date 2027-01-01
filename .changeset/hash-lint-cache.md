---
"@flint.fyi/core": minor
---

Breaking: `LinterHost` requires a `hashFiles` method, which returns the base64 SHA-256 hash of each existing file's bytes.
The lint cache compares every file by content hash instead of modification time, including linted files, their dependencies, the Flint config, and package.json.
It re-lints every file when an install changes the state file its package manager writes, such as `node_modules/.package-lock.json` for npm, `node_modules/.pnpm/lock.yaml` for pnpm, or `.pnp.cjs` for Yarn Plug'n'Play, and after a file changes while it is being linted.
