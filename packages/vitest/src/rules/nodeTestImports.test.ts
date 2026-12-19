import { nodeRuleTester } from "../ruleTester.ts";
import rule from "./nodeTestImports.ts";

nodeRuleTester.describe(rule, {
	invalid: [
		{
			code: `
import { describe } from "node:test";
`,
			output: `
import { describe } from "vitest";
`,
			snapshot: `
import { describe } from "node:test";
                         ~~~~~~~~~~~
                         This \`node:test\` import will not work when using Vitest.
`,
		},
		{
			code: `
import * as test from "node:test";
`,
			output: `
import * as test from "vitest";
`,
			snapshot: `
import * as test from "node:test";
                      ~~~~~~~~~~~
                      This \`node:test\` import will not work when using Vitest.
`,
		},
	],
	valid: [
		{
			code: `import { describe } from "other";`,
			files: {
				"node_modules/other/index.d.ts": `export const describe: () => void;`,
				"node_modules/other/package.json": "{}",
			},
		},
		`import { describe } from "vitest";`,
		`import * as vitest from "vitest";`,
	],
});
