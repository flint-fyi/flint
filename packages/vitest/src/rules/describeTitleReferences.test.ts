import { ruleTester } from "../ruleTester.ts";
import rule from "./describeTitleReferences.ts";

const files = {
	"node_modules/my-function/index.d.ts": `
export function myFunction(): void;
export class MyClass {}
export const otherValue: string;
`,
};

ruleTester.describe(rule, {
	invalid: [
		{
			code: `
import { myFunction } from "my-function";
describe("myFunction", () => {});
`,
			files,
			output: `
import { myFunction } from "my-function";
describe(myFunction, () => {});
`,
			snapshot: `
import { myFunction } from "my-function";
describe("myFunction", () => {});
         ~~~~~~~~~~~~
         Prefer using \`myFunction\` as the describe title.
`,
		},
		{
			code: `
import { myFunction as localFunction } from "my-function";
describe(localFunction.name, () => {});
`,
			files,
			output: `
import { myFunction as localFunction } from "my-function";
describe(localFunction, () => {});
`,
			snapshot: `
import { myFunction as localFunction } from "my-function";
describe(localFunction.name, () => {});
         ~~~~~~~~~~~~~~~~~~
         Prefer using \`localFunction\` as the describe title.
`,
		},
		{
			code: `
import { MyClass } from "my-function";
describe("MyClass", () => {});
`,
			files,
			output: `
import { MyClass } from "my-function";
describe(MyClass, () => {});
`,
			snapshot: `
import { MyClass } from "my-function";
describe("MyClass", () => {});
         ~~~~~~~~~
         Prefer using \`MyClass\` as the describe title.
`,
		},
		{
			code: `
function myFunction() {}
describe("myFunction", () => {});
`,
			output: `
function myFunction() {}
describe(myFunction, () => {});
`,
			snapshot: `
function myFunction() {}
describe("myFunction", () => {});
         ~~~~~~~~~~~~
         Prefer using \`myFunction\` as the describe title.
`,
		},
	],
	valid: [
		{
			code: `
import { myFunction } from "my-function";
describe(myFunction, () => {});
`,
			files,
		},
		{
			code: `
import { myFunction } from "my-function";
describe("otherFunction", () => {});
`,
			files,
		},
		{
			code: `
import { myFunction } from "my-function";
it("myFunction", () => {});
`,
			files,
		},
		{
			code: `
import { myFunction } from "my-function";
describe.todo("myFunction");
`,
			files,
		},
		{
			code: `
import type { myFunction } from "my-function";
describe("myFunction", () => {});
`,
			files,
		},
		{
			code: `
import { type myFunction } from "my-function";
describe("myFunction", () => {});
`,
			files,
		},
		{
			code: `
import { otherValue } from "my-function";
describe("otherValue", () => {});
`,
			files,
		},
		{
			code: `
import { myFunction } from "my-function";
function run() {
	const myFunction = "not a function";
	describe("myFunction", () => {});
}
`,
			files,
		},
		`
const myFunction = "myFunction";
describe("myFunction", () => {});
`,
	],
});
