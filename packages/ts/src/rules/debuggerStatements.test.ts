import rule from "./debuggerStatements.ts";
import { domLibRuleTester } from "./ruleTester.ts";

domLibRuleTester.describe(rule, {
	invalid: [
		{
			code: `
debugger;
`,
			snapshot: `
debugger;
~~~~~~~~~
Debugger statements should not be used in production code.
`,
			suggestions: [
				{
					id: "removeDebugger",
					updated: `

`,
				},
			],
		},
		{
			code: `
function test() {
	debugger;
}
`,
			snapshot: `
function test() {
	debugger;
	~~~~~~~~~
	Debugger statements should not be used in production code.
}
`,
			suggestions: [
				{
					id: "removeDebugger",
					updated: `
function test() {
	
}
`,
				},
			],
		},
		{
			code: `
declare const condition: boolean;

if (condition) {
	debugger;
}
`,
			snapshot: `
declare const condition: boolean;

if (condition) {
	debugger;
	~~~~~~~~~
	Debugger statements should not be used in production code.
}
`,
			suggestions: [
				{
					id: "removeDebugger",
					updated: `
declare const condition: boolean;

if (condition) {
	
}
`,
				},
			],
		},
		{
			code: `
declare const condition: boolean;
declare function run(): void;

if (condition) debugger;
run();
`,
			snapshot: `
declare const condition: boolean;
declare function run(): void;

if (condition) debugger;
               ~~~~~~~~~
               Debugger statements should not be used in production code.
run();
`,
			suggestions: [
				{
					id: "removeDebugger",
					updated: `
declare const condition: boolean;
declare function run(): void;

if (condition) {}
run();
`,
				},
			],
		},
		{
			code: `
declare const run: () => void;
const first = run
debugger;
// Call it again.
(run)()
`,
			snapshot: `
declare const run: () => void;
const first = run
debugger;
~~~~~~~~~
Debugger statements should not be used in production code.
// Call it again.
(run)()
`,
			suggestions: [
				{
					id: "removeDebugger",
					updated: `
declare const run: () => void;
const first = run

// Call it again.
;(run)()
`,
				},
			],
		},
	],
	valid: [
		`console.log("debugging");`,
		`function test() { console.log("test"); }`,
		`for (let i = 0; i < 10; i++) { break; }`,
		`for (let i = 0; i < 10; i++) { continue; }`,
		`function test() { return; }`,
		`throw new Error("test");`,
	],
});
