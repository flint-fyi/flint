import "@flint.fyi/astro-language";

import rule from "../../../ts/src/rules/emptyBlocks.ts";
import { ruleTester } from "./ruleTester.ts";

// Astro generates an empty block between the frontmatter and the template.
ruleTester.describe(rule, {
	invalid: [
		{
			code: `
---
const title = "Hello";
if (title) {}
---
<h1>{title}</h1>
`,
			snapshot: `
---
const title = "Hello";
if (title) {}
           ~~
           Empty block statements should be removed or contain code.
---
<h1>{title}</h1>
`,
		},
	],
	valid: [
		`
---
const title = "Hello";
---
<h1>{title}</h1>
`,
	],
});
