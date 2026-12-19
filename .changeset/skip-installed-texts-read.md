---
"@flint.fyi/core": patch
"@flint.fyi/utils": minor
---

Lint sessions no longer keep the text of files they read from installed packages under `node_modules`, since package managers' install state files already invalidate the cache for them.
Generated directories whose names npm doesn't allow, such as SvelteKit's `node_modules/$app` or Prisma's `node_modules/.prisma`, are still kept.
`@flint.fyi/utils` exports `isInstalledPath`, which reports whether a path is in an installed package.
