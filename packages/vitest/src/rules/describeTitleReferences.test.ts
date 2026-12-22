import { ruleTester } from "../ruleTester.ts";
import rule from "./describeTitleReferences.ts";

const message =
	"Use the function or class itself as the `describe` title instead of a string with its name.";

ruleTester.describe(rule, {
	invalid: [
		{
			code: `
import { myFunction } from "./myFunction";

describe("myFunction", () => {});
`,
			files: {
				"myFunction.ts": "export function myFunction() {}",
			},
			output: `
import { myFunction } from "./myFunction";

describe(myFunction, () => {});
`,
			snapshot: `
import { myFunction } from "./myFunction";

describe("myFunction", () => {});
         ~~~~~~~~~~~~
         ${message}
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
         ${message}
`,
		},
		{
			code: `
class MyClass {}

describe("MyClass", () => {});
`,
			output: `
class MyClass {}

describe(MyClass, () => {});
`,
			snapshot: `
class MyClass {}

describe("MyClass", () => {});
         ~~~~~~~~~
         ${message}
`,
		},
		{
			code: `
const myFunction = () => {};

describe("myFunction", () => {});
`,
			output: `
const myFunction = () => {};

describe(myFunction, () => {});
`,
			snapshot: `
const myFunction = () => {};

describe("myFunction", () => {});
         ~~~~~~~~~~~~
         ${message}
`,
		},
		{
			code: `
const MyClass = class {};

suite.only("MyClass", () => {});
`,
			output: `
const MyClass = class {};

suite.only(MyClass, () => {});
`,
			snapshot: `
const MyClass = class {};

suite.only("MyClass", () => {});
           ~~~~~~~~~
           ${message}
`,
		},
		{
			code: `
function myFunction() {}

describe.skip("myFunction", () => {});
`,
			output: `
function myFunction() {}

describe.skip(myFunction, () => {});
`,
			snapshot: `
function myFunction() {}

describe.skip("myFunction", () => {});
              ~~~~~~~~~~~~
              ${message}
`,
		},
		{
			code: `
function myFunction() {}

describe("outer", () => {
	describe("myFunction", () => {});
});
`,
			output: `
function myFunction() {}

describe("outer", () => {
	describe(myFunction, () => {});
});
`,
			snapshot: `
function myFunction() {}

describe("outer", () => {
	describe("myFunction", () => {});
	         ~~~~~~~~~~~~
	         ${message}
});
`,
		},
	],
	valid: [
		{
			code: `
import { myFunction } from "./myFunction";

describe(myFunction, () => {});
`,
			files: {
				"myFunction.ts": "export function myFunction() {}",
			},
		},
		`
describe("myFunction", () => {});
`,
		`
const myFunction = "not a function";

describe("myFunction", () => {});
`,
		`
const myFunction = { name: "myFunction" };

describe("myFunction", () => {});
`,
		{
			code: `
import * as myFunction from "./myFunction";

describe("myFunction", () => {});
`,
			files: {
				"myFunction.ts": "export function myFunction() {}",
			},
		},
		{
			code: `
import type { MyClass } from "./MyClass";

describe("MyClass", () => {});
`,
			files: {
				"MyClass.ts": "export class MyClass {}",
			},
		},
		`
function myFunction() {}

function run(myFunction: string) {
	describe("myFunction", () => {});
}
`,
		`
function myFunction() {}

describe("myFunction does things", () => {});
`,
		`
function myFunction() {}

test("myFunction", () => {});
`,
	],
});
