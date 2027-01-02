import "@flint.fyi/astro-language";

import rule from "../../../ts/src/rules/constructorGenericCalls.ts";
import { ruleTester } from "./ruleTester.ts";

ruleTester.describe(rule, {
	invalid: [
		{
			code: `
---
const value: Map<string, number> = new Map();
---
`,
			output: `
---
const value = new Map<string, number>();
---
`,
			snapshot: `
---
const value: Map<string, number> = new Map();
                ~~~~~~~~~~~~~~~~
                Prefer specifying the type argument on the constructor call instead of the type annotation.
---
`,
		},
	],
	valid: [
		`
---
const value = new Map<string, number>();
---
`,
	],
});
