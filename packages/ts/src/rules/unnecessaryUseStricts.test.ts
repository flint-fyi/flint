import { createRuleTesterTSConfig } from "@flint.fyi/typescript-language";

import { scriptRuleTester } from "./ruleTester.ts";
import rule from "./unnecessaryUseStricts.ts";

scriptRuleTester.describe(rule, {
	invalid: [
		{
			code: `
"use strict";

export function foo() {
    return 42;
}
`,
			output: `
export function foo() {
    return 42;
}
`,
			snapshot: `
"use strict";
~~~~~~~~~~~~~
This \`"use strict"\` directive is redundant and can be safely removed.

export function foo() {
    return 42;
}
`,
		},
		{
			code: `
'use strict';

export const value = 10;
`,
			output: `
export const value = 10;
`,
			snapshot: `
'use strict';
~~~~~~~~~~~~~
This \`"use strict"\` directive is redundant and can be safely removed.

export const value = 10;
`,
		},
		{
			code: `
"use strict";

import { something } from "./module";
`,
			files: {
				"module.ts": `
export const something = 1;
`,
			},
			output: `
import { something } from "./module";
`,
			snapshot: `
"use strict";
~~~~~~~~~~~~~
This \`"use strict"\` directive is redundant and can be safely removed.

import { something } from "./module";
`,
		},
		{
			code: `
"use strict";

export default class MyClass {}
`,
			output: `
export default class MyClass {}
`,
			snapshot: `
"use strict";
~~~~~~~~~~~~~
This \`"use strict"\` directive is redundant and can be safely removed.

export default class MyClass {}
`,
		},
		{
			code: `
"use strict";
export {};
`,
			output: `
export {};
`,
			snapshot: `
"use strict";
~~~~~~~~~~~~~
This \`"use strict"\` directive is redundant and can be safely removed.
export {};
`,
		},
		{
			code: `
"use strict";
export const value = 42;
`,
			output: `
export const value = 42;
`,
			snapshot: `
"use strict";
~~~~~~~~~~~~~
This \`"use strict"\` directive is redundant and can be safely removed.
export const value = 42;
`,
		},
		{
			code: `
"use strict";
/** @typedef {string} Name */
export const value = 1;
`,
			fileName: "file.js",
			files: createRuleTesterTSConfig({
				allowJs: true,
				checkJs: true,
				moduleDetection: "auto",
				noEmit: true,
			}),
			output: `
/** @typedef {string} Name */
export const value = 1;
`,
			snapshot: `
"use strict";
~~~~~~~~~~~~~
This \`"use strict"\` directive is redundant and can be safely removed.
/** @typedef {string} Name */
export const value = 1;
`,
		},
		{
			code: `
/** @import { Shape } from "./shape.ts" */
"use strict";
export const value = 1;
`,
			fileName: "file.js",
			files: {
				...createRuleTesterTSConfig({
					allowImportingTsExtensions: true,
					allowJs: true,
					checkJs: true,
					moduleDetection: "auto",
					noEmit: true,
				}),
				"shape.ts": "export interface Shape {}",
			},
			output: `
/** @import { Shape } from "./shape.ts" */
export const value = 1;
`,
			snapshot: `
/** @import { Shape } from "./shape.ts" */
"use strict";
~~~~~~~~~~~~~
This \`"use strict"\` directive is redundant and can be safely removed.
export const value = 1;
`,
		},
		{
			code: `
"use strict"; // flint-disable-line ts/someRule
// Keeps this comment.
export const value = 1;
`,
			output: `
// Keeps this comment.
export const value = 1;
`,
			snapshot: `
"use strict"; // flint-disable-line ts/someRule
~~~~~~~~~~~~~
This \`"use strict"\` directive is redundant and can be safely removed.
// Keeps this comment.
export const value = 1;
`,
		},
	],
	valid: [
		`
function foo() {
    return 42;
}
`,
		`
const value = 10;
`,
		`
// No imports or exports means not a module
"use strict";

function foo() {
    return 42;
}
`,
		`
// Comments don't make it a module
"use strict";

// Some comment
const message = "hello";
void message;
`,
	],
});
