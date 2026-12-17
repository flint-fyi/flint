import { domLibRuleTester } from "./ruleTester.ts";
import rule from "./unassignedVariables.ts";

domLibRuleTester.describe(rule, {
	invalid: [
		{
			code: `
let value;
`,
			snapshot: `
let value;
    ~~~~~
    Variable 'value' is declared but never assigned a value.
`,
		},
		{
			code: `
var variable;
console.log(variable);
`,
			snapshot: `
var variable;
    ~~~~~~~~
    Variable 'variable' is declared but never assigned a value.
console.log(variable);
`,
		},
		{
			code: `
let unassigned: number;
`,
			snapshot: `
let unassigned: number;
    ~~~~~~~~~~
    Variable 'unassigned' is declared but never assigned a value.
`,
		},
		{
			code: `
function example() {
    let local;
    return local;
}
`,
			snapshot: `
function example() {
    let local;
        ~~~~~
        Variable 'local' is declared but never assigned a value.
    return local;
}
`,
		},
		{
			code: `
for (let index; ; ) {}
`,
			snapshot: `
for (let index; ; ) {}
         ~~~~~
         Variable 'index' is declared but never assigned a value.
`,
		},
	],
	valid: [
		`let assigned = 5;`,
		`const constant = 10;`,
		`var variable = "hello";`,
		`let value: number = 42;`,
		`let x; x = 5;`,
		`let y; y = 10; console.log(y);`,
		`var z = 0; z += 1;`,
		`let counter = 0; counter++;`,
		`let value = 0; value--;`,
		`for (let index = 0; index < 10; index++) {}`,
		`for (let item = 0; item < 10; item++) {}`,
		`let result; result ||= "default";`,
		`let data; data &&= "value";`,
		`let nullish; nullish ??= "fallback";`,
		`declare const values: number[]; let value; [value] = values;`,
		`declare const object: { value: number }; let value; ({ value } = object);`,
		`declare const values: number[]; let value; for (value of values) {}`,
		`declare const object: Record<string, number>; let key; for (key in object) {}`,
		`declare const values: number[]; for (let value of values) {}`,
		`declare const values: number[]; for (var value of values) {}`,
		`declare const object: Record<string, number>; for (let key in object) {}`,
		`declare const object: Record<string, number>; for (var key in object) {}`,
		`declare const values: AsyncIterable<number>; async function example() { for await (let value of values) {} }`,
		`declare const values: number[]; for (const value of values) {}`,
		`declare const object: Record<string, number>; for (const key in object) {}`,
		`declare const object: Record<string, number>; for (const [key, value] of Object.entries(object)) {}`,
		`declare const object: Record<string, number>; for (let [key, value] of Object.entries(object)) {}`,
		`declare const values: { value: number }[]; for (const { value } of values) {}`,
		`declare const values: { value: number }[]; for (let { value } of values) {}`,
	],
});
