import { createRuleTesterTSConfig } from "@flint.fyi/typescript-language";

import rule from "./arrayFilteredFinds.ts";
import { ruleTester } from "./ruleTester.ts";

ruleTester.describe(rule, {
	invalid: [
		{
			code: `
declare const array: number[];
array.filter((value) => value > 0)[0];
`,
			output: `
declare const array: number[];
array.find((value) => value > 0);
`,
			snapshot: `
declare const array: number[];
array.filter((value) => value > 0)[0];
~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~
Prefer \`.find()\` over \`.filter()[0]\`.
`,
		},
		{
			code: `
declare const array: number[];
array.filter((value) => value > 0).shift();
`,
			output: `
declare const array: number[];
array.find((value) => value > 0);
`,
			snapshot: `
declare const array: number[];
array.filter((value) => value > 0).shift();
~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~
Prefer \`.find()\` over \`.filter()[0]\`.
`,
		},
		{
			code: `
declare const array: number[];
array.filter((value) => value > 0).at(0);
`,
			output: `
declare const array: number[];
array.find((value) => value > 0);
`,
			snapshot: `
declare const array: number[];
array.filter((value) => value > 0).at(0);
~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~
Prefer \`.find()\` over \`.filter()[0]\`.
`,
		},
		{
			code: `
declare const array: number[];
array.filter((value) => value > 0).pop();
`,
			snapshot: `
declare const array: number[];
array.filter((value) => value > 0).pop();
~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~
Prefer \`.findLast()\` over \`.filter().pop()\` or \`.filter().at(-1)\`.
`,
		},
		{
			code: `
declare const array: number[];
array.filter((value) => value > 0).at(-1);
`,
			snapshot: `
declare const array: number[];
array.filter((value) => value > 0).at(-1);
~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~
Prefer \`.findLast()\` over \`.filter().pop()\` or \`.filter().at(-1)\`.
`,
		},
		{
			code: `
declare const array: string[];
declare const thisArg: unknown;

array.filter((value) => value.length > 5, thisArg)[0];
`,
			output: `
declare const array: string[];
declare const thisArg: unknown;

array.find((value) => value.length > 5, thisArg);
`,
			snapshot: `
declare const array: string[];
declare const thisArg: unknown;

array.filter((value) => value.length > 5, thisArg)[0];
~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~
Prefer \`.find()\` over \`.filter()[0]\`.
`,
		},
		{
			code: `
function process<T extends number[]>(arr: T) {
	return arr.filter((value) => value > 0)[0];
}
`,
			output: `
function process<T extends number[]>(arr: T) {
	return arr.find((value) => value > 0);
}
`,
			snapshot: `
function process<T extends number[]>(arr: T) {
	return arr.filter((value) => value > 0)[0];
	       ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~
	       Prefer \`.find()\` over \`.filter()[0]\`.
}
`,
		},
		{
			code: `
declare const array: number[] | undefined;
array?.filter((value) => value > 0)[0];
`,
			output: `
declare const array: number[] | undefined;
array?.find((value) => value > 0);
`,
			snapshot: `
declare const array: number[] | undefined;
array?.filter((value) => value > 0)[0];
~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~
Prefer \`.find()\` over \`.filter()[0]\`.
`,
		},
		{
			code: `
declare const array: (number | string)[];
declare function isString(value: unknown): value is string;
array.filter<string>(isString)[0];
`,
			output: `
declare const array: (number | string)[];
declare function isString(value: unknown): value is string;
array.find<string>(isString);
`,
			snapshot: `
declare const array: (number | string)[];
declare function isString(value: unknown): value is string;
array.filter<string>(isString)[0];
~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~
Prefer \`.find()\` over \`.filter()[0]\`.
`,
		},
		{
			code: `
declare const array: number[];
array
	.filter((value) => value > 0)
	// The first match wins.
	.at(0);
`,
			snapshot: `
declare const array: number[];
array
~~~~~
Prefer \`.find()\` over \`.filter()[0]\`.
	.filter((value) => value > 0)
	~~~~~~~~~~~~~~~~~~~~~~~~~~~~~
	// The first match wins.
	~~~~~~~~~~~~~~~~~~~~~~~~
	.at(0);
	~~~~~~
`,
		},
		{
			code: `
declare const array: number[];
array.filter((value) => /* positive */ value > 0)[0]; // first
`,
			output: `
declare const array: number[];
array.find((value) => /* positive */ value > 0); // first
`,
			snapshot: `
declare const array: number[];
array.filter((value) => /* positive */ value > 0)[0]; // first
~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~
Prefer \`.find()\` over \`.filter()[0]\`.
`,
		},
		{
			code: `
declare const array: number[] | undefined;
array?.filter((value) => value > 0).pop();
`,
			snapshot: `
declare const array: number[] | undefined;
array?.filter((value) => value > 0).pop();
~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~
Prefer \`.findLast()\` over \`.filter().pop()\` or \`.filter().at(-1)\`.
`,
		},
	],
	valid: [
		{
			code: `
declare const array: number[];
array.filter((value) => value > 0).pop();
`,
			files: createRuleTesterTSConfig({ lib: ["es2022"] }),
		},
		{
			code: `
declare const array: number[];
array.filter((value) => value > 0).at(-1);
`,
			files: createRuleTesterTSConfig({ lib: ["es2022"] }),
		},
		`
declare const array: number[];
array.find((value) => value > 0);
`,
		`
declare const array: number[];
array.findLast((value) => value > 0);
`,
		`
declare const array: number[];
array.filter((value) => value > 0);
`,
		`
declare const array: number[];
array.filter((value) => value > 0)[1];
`,
		`
declare const array: number[];
array.filter((value) => value > 0).length;
`,
		`
declare const array: number[];
array.filter((value) => value > 0).map((v) => v * 2);
`,
		`
declare const array: number[];
const filtered = array.filter((value) => value > 0);
`,
		`
declare const array: number[];
array.filter((value) => value > 0).at(1);
`,
		`
declare const array: number[];
array.filter((value) => value > 0).at(-2);
`,
		`
declare const collection: { filter(): number[] };
collection.filter()[0];
`,
		`
declare const array: number[];
array.map((value) => value > 0)[0];
`,
		`
declare const obj: { filter(fn: (x: number) => boolean): number[] };
obj.filter((x) => x > 0)[0];
`,
	],
});
