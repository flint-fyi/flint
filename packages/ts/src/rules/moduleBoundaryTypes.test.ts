import { createRuleTesterTSConfig } from "@flint.fyi/typescript-language";

import rule from "./moduleBoundaryTypes.ts";
import { ruleTester } from "./ruleTester.ts";

const javascriptFile = {
	fileName: "file.js",
	files: createRuleTesterTSConfig({
		allowJs: true,
		checkJs: false,
		noEmit: true,
	}),
};

const implicitAnyFiles = createRuleTesterTSConfig({ noImplicitAny: false });

const otherModuleFiles = {
	...createRuleTesterTSConfig({
		allowImportingTsExtensions: true,
		noEmit: true,
	}),
	"other.ts": "export function getValue() { return 1; }",
};

ruleTester.describe(rule, {
	invalid: [
		{
			code: `
export function getValue() {
    return 1;
}
`,
			snapshot: `
export function getValue() {
                ~~~~~~~~
                This function is part of the module's exports but has no explicit return type.
    return 1;
}
`,
		},
		{
			code: `
export function double(value) {
    return value * 2;
}
`,
			files: implicitAnyFiles,
			snapshot: `
export function double(value) {
                ~~~~~~
                This function is part of the module's exports but has no explicit return type.
                       ~~~~~
                       This parameter is part of the module's exports but has no explicit type.
    return value * 2;
}
`,
		},
		{
			code: `
export function double(value): number {
    return value * 2;
}
`,
			files: implicitAnyFiles,
			snapshot: `
export function double(value): number {
                       ~~~~~
                       This parameter is part of the module's exports but has no explicit type.
    return value * 2;
}
`,
		},
		{
			code: `
export default function () {
    return 1;
}
`,
			snapshot: `
export default function () {
               ~~~~~~~~
               This function is part of the module's exports but has no explicit return type.
    return 1;
}
`,
		},
		{
			code: `
export default async function () {
    return 1;
}
`,
			snapshot: `
export default async function () {
                     ~~~~~~~~
                     This function is part of the module's exports but has no explicit return type.
    return 1;
}
`,
		},
		{
			code: `
export const getValue = () => 1;
`,
			snapshot: `
export const getValue = () => 1;
                           ~~
                           This function is part of the module's exports but has no explicit return type.
`,
		},
		{
			code: `
export const getValue = function () {
    return 1;
};
`,
			snapshot: `
export const getValue = function () {
                        ~~~~~~~~
                        This function is part of the module's exports but has no explicit return type.
    return 1;
};
`,
		},
		{
			code: `
export default () => 1;
`,
			snapshot: `
export default () => 1;
                  ~~
                  This function is part of the module's exports but has no explicit return type.
`,
		},
		{
			code: `
const getValue = () => 1;
export = getValue;
`,
			fileName: "file.cts",
			snapshot: `
const getValue = () => 1;
                    ~~
                    This function is part of the module's exports but has no explicit return type.
export = getValue;
`,
		},
		{
			code: `
function getValue() {
    return 1;
}
export { getValue as value };
`,
			snapshot: `
function getValue() {
         ~~~~~~~~
         This function is part of the module's exports but has no explicit return type.
    return 1;
}
export { getValue as value };
`,
		},
		{
			code: `
function getValue() {
    return 1;
}
export { getValue };
export default getValue;
`,
			snapshot: `
function getValue() {
         ~~~~~~~~
         This function is part of the module's exports but has no explicit return type.
    return 1;
}
export { getValue };
export default getValue;
`,
		},
		{
			code: `
export function read({ name }, [first], ...rest): void {}
`,
			files: implicitAnyFiles,
			snapshot: `
export function read({ name }, [first], ...rest): void {}
                     ~~~~~~~~
                     This parameter is part of the module's exports but has no explicit type.
                               ~~~~~~~
                               This parameter is part of the module's exports but has no explicit type.
                                           ~~~~
                                           This parameter is part of the module's exports but has no explicit type.
`,
		},
		{
			code: `
export class Counter {
    constructor(start) {}
    get count() { return 1; }
    set count(value) {}
    increment(amount: number) { return amount; }
    protected reset() {}
    static create = () => new Counter(0);
}
`,
			files: implicitAnyFiles,
			snapshot: `
export class Counter {
    constructor(start) {}
                ~~~~~
                This parameter is part of the module's exports but has no explicit type.
    get count() { return 1; }
        ~~~~~
        This function is part of the module's exports but has no explicit return type.
    set count(value) {}
              ~~~~~
              This parameter is part of the module's exports but has no explicit type.
    increment(amount: number) { return amount; }
    ~~~~~~~~~
    This function is part of the module's exports but has no explicit return type.
    protected reset() {}
              ~~~~~
              This function is part of the module's exports but has no explicit return type.
    static create = () => new Counter(0);
                       ~~
                       This function is part of the module's exports but has no explicit return type.
}
`,
		},
		{
			code: `
export abstract class Reader {
    abstract read();
}
`,
			files: implicitAnyFiles,
			snapshot: `
export abstract class Reader {
    abstract read();
             ~~~~
             This function is part of the module's exports but has no explicit return type.
}
`,
		},
		{
			code: `
export default class {
    read() {}
}
`,
			snapshot: `
export default class {
    read() {}
    ~~~~
    This function is part of the module's exports but has no explicit return type.
}
`,
		},
		{
			code: `
const read = () => 1;
export const handlers = {
    list: [() => 2],
    nested: { write() {} },
    read,
};
`,
			snapshot: `
const read = () => 1;
                ~~
                This function is part of the module's exports but has no explicit return type.
export const handlers = {
    list: [() => 2],
              ~~
              This function is part of the module's exports but has no explicit return type.
    nested: { write() {} },
              ~~~~~
              This function is part of the module's exports but has no explicit return type.
    read,
};
`,
		},
		{
			code: `
export const add = (left) => (right: number) => left + right;
`,
			files: implicitAnyFiles,
			snapshot: `
export const add = (left) => (right: number) => left + right;
                    ~~~~
                    This parameter is part of the module's exports but has no explicit type.
                                             ~~
                                             This function is part of the module's exports but has no explicit return type.
`,
		},
		{
			code: `
export function add(left: number) {
    return function (right: number) {
        return left + right;
    };
}
`,
			snapshot: `
export function add(left: number) {
    return function (right: number) {
           ~~~~~~~~
           This function is part of the module's exports but has no explicit return type.
        return left + right;
    };
}
`,
		},
		{
			code: `
export function choose(value: boolean) {
    if (value) {
        return () => 1;
    }
    return 2;
}
`,
			snapshot: `
export function choose(value: boolean) {
                ~~~~~~
                This function is part of the module's exports but has no explicit return type.
    if (value) {
        return () => 1;
    }
    return 2;
}
`,
		},
		{
			code: `
export const getValue = () => 1 as number;
`,
			snapshot: `
export const getValue = () => 1 as number;
                           ~~
                           This function is part of the module's exports but has no explicit return type.
`,
		},
		{
			code: `
/**
 * @param {number} value
 * @returns {number}
 */
export function double(value) {
    return value * 2;
}
`,
			files: implicitAnyFiles,
			snapshot: `
/**
 * @param {number} value
 * @returns {number}
 */
export function double(value) {
                ~~~~~~
                This function is part of the module's exports but has no explicit return type.
                       ~~~~~
                       This parameter is part of the module's exports but has no explicit type.
    return value * 2;
}
`,
		},
		{
			code: `
/** @type {() => number} */
export const getValue = () => 1;
`,
			snapshot: `
/** @type {() => number} */
export const getValue = () => 1;
                           ~~
                           This function is part of the module's exports but has no explicit return type.
`,
		},
		{
			...javascriptFile,
			code: `
export function halve(value) {
    return value / 2;
}
`,
			snapshot: `
export function halve(value) {
                ~~~~~
                This function is part of the module's exports but has no explicit return type.
                      ~~~~~
                      This parameter is part of the module's exports but has no explicit type.
    return value / 2;
}
`,
		},
		{
			...javascriptFile,
			code: `
/**
 * Doubles a value.
 * @param value - The value to double.
 * @returns The doubled value.
 */
export function double(value) {
    return value * 2;
}
`,
			snapshot: `
/**
 * Doubles a value.
 * @param value - The value to double.
 * @returns The doubled value.
 */
export function double(value) {
                ~~~~~~
                This function is part of the module's exports but has no explicit return type.
                       ~~~~~
                       This parameter is part of the module's exports but has no explicit type.
    return value * 2;
}
`,
		},
		{
			...javascriptFile,
			code: `
/** @param {number} left */
export function add(left, right) {
    return left + right;
}
`,
			snapshot: `
/** @param {number} left */
export function add(left, right) {
                ~~~
                This function is part of the module's exports but has no explicit return type.
                          ~~~~~
                          This parameter is part of the module's exports but has no explicit type.
    return left + right;
}
`,
		},
		{
			...javascriptFile,
			code: `
/** @returns {number} */
export const double = (value) => value * 2;
`,
			snapshot: `
/** @returns {number} */
export const double = (value) => value * 2;
                       ~~~~~
                       This parameter is part of the module's exports but has no explicit type.
`,
		},
		{
			...javascriptFile,
			code: `
/** @param {number} left */
export const add = (left) => (right) => left + right;
`,
			snapshot: `
/** @param {number} left */
export const add = (left) => (right) => left + right;
                              ~~~~~
                              This parameter is part of the module's exports but has no explicit type.
                                     ~~
                                     This function is part of the module's exports but has no explicit return type.
`,
		},
		{
			...javascriptFile,
			code: `
export class Counter {
    /** @param {number} amount */
    increment(amount) { return amount; }
}
`,
			snapshot: `
export class Counter {
    /** @param {number} amount */
    increment(amount) { return amount; }
    ~~~~~~~~~
    This function is part of the module's exports but has no explicit return type.
}
`,
		},
		{
			...javascriptFile,
			code: `
export const getValue = () => (1);
`,
			snapshot: `
export const getValue = () => (1);
                           ~~
                           This function is part of the module's exports but has no explicit return type.
`,
		},
	],
	valid: [
		`function getValue() { return 1; }`,
		`const getValue = () => 1; export {};`,
		`export const value = 1;`,
		{ code: `export * from "./other.ts";`, files: otherModuleFiles },
		{ code: `export { getValue } from "./other.ts";`, files: otherModuleFiles },
		{
			code: `import { getValue } from "./other.ts"; export { getValue };`,
			files: otherModuleFiles,
		},
		`export default Array;`,
		`export function getValue(): number { return 1; }`,
		`export function log(value: any): void {}`,
		`export function log(value = 1): void {}`,
		`export function read({ name }: { name: string }, ...rest: string[]): void {}`,
		`export declare function getValue(): number;`,
		`export const getValue = (): number => 1;`,
		`export const getValue: () => number = () => 1;`,
		`export const getValue = (() => 1) as () => number;`,
		`export const getValue = <() => number>(() => 1);`,
		`export default { getValue: () => 1 } satisfies Record<string, () => number>;`,
		`export const values = [1].map((value) => value * 2);`,
		`export const values = new Promise((resolve) => { resolve(1); });`,
		`export const getValue = () => ({ value: 1 }) as const;`,
		`export const getValue = () => ({ value: 1 }) as const satisfies object;`,
		`export const add = (left: number) => (right: number): number => left + right;`,
		`export const add = (left: number): ((right: number) => number) => (right) => left + right;`,
		`export function outer(): void { function inner(value: number) { return value; } }`,
		`
export function parse(value: string): string;
export function parse(value: number): number;
export function parse(value: number | string) { return value; }
`,
		`export class Counter { #reset() {} private count() {} private read = () => 1; constructor(start: number) {} set value(value: number) {} }`,
		`export class Counter { read: () => number = () => 1; count = 1; }`,
		`class Counter { read() {} }`,
		`export class Counter { static create(): Counter { return new Counter(); } self = Counter; }`,
		{
			...javascriptFile,
			code: `
/** @returns {void} */
export function run() { return; }
`,
		},
		{
			...javascriptFile,
			code: `
/**
 * @param {number} left
 * @param {number} [right]
 * @returns {number}
 */
export function add(left, right) { return left + (right ?? 0); }
`,
		},
		{
			...javascriptFile,
			code: `
/** @returns {number} */
export function double(/** @type {number} */ value) { return value * 2; }
`,
		},
		{
			...javascriptFile,
			code: `
/**
 * @param {number} value
 * @returns {number}
 */
export const double = (value) => value * 2;
`,
		},
		{
			...javascriptFile,
			code: `
/**
 * @param {number} value
 * @returns {number}
 */
const double = (value) => value * 2;
export { double };
`,
		},
		{
			...javascriptFile,
			code: `
/**
 * @param {number} value
 * @returns {number}
 */
export default (value) => value * 2;
`,
		},
		{
			...javascriptFile,
			code: `
/**
 * @param {object} options
 * @param {string} options.name
 * @returns {string}
 */
export function read({ name }) { return name; }
`,
		},
		{
			...javascriptFile,
			code: `
/** @param {...string} names @returns {void} */
export function log(...names) {}
`,
		},
		{
			...javascriptFile,
			code: `
/** @type {(value: number) => number} */
export const double = (value) => value * 2;
`,
		},
		{
			...javascriptFile,
			code: `
/** @type {(value: number) => number} */
export function double(value) { return value * 2; }
`,
		},
		{
			...javascriptFile,
			code: `
/**
 * @callback Double
 * @param {number} value
 * @returns {number}
 */

/** @type {Double} */
export const double = (value) => value * 2;
`,
		},
		{
			...javascriptFile,
			code: `export const double = /** @type {(value: number) => number} */ ((value) => value * 2);`,
		},
		{
			...javascriptFile,
			code: `export default /** @satisfies {Record<string, (value: number) => number>} */ ({ double: (value) => value * 2 });`,
		},
		{
			...javascriptFile,
			code: `
/** @satisfies {Record<string, (value: number) => number>} */
export const handlers = { double: (value) => value * 2 };
`,
		},
		{
			...javascriptFile,
			code: `
export const handlers = {
    /** @type {(value: number) => number} */
    double: (value) => value * 2,
};
`,
		},
		{
			...javascriptFile,
			code: `export const getValue = () => /** @type {const} */ ({ value: 1 });`,
		},
		{
			...javascriptFile,
			code: `
/** @returns {(right: number) => number} */
export const add = (/** @type {number} */ left) => (right) => left + right;
`,
		},
		{
			...javascriptFile,
			code: `
/**
 * @overload
 * @param {string} value
 * @returns {string}
 */
/**
 * @overload
 * @param {number} value
 * @returns {number}
 */
export function parse(value) { return value; }
`,
		},
		{
			...javascriptFile,
			code: `
export class Counter {
    /** @private */
    reset() {}

    /** @type {() => number} */
    read = () => 1;

    /** @returns {number} */
    get count() { return 1; }

    /** @param {number} value */
    set count(value) {}
}
`,
		},
	],
});
