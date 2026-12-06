---
"@flint.fyi/cli": patch
"flint": patch
---

Move the TypeScript patch for Vue, Svelte, and Astro support from `@flint.fyi/cli` into the `flint` bin.
The bin now registers the patch as a Node.js module hook before anything else loads, so every command, including `flint --lsp`, shares one patch instead of each entry point installing its own.
