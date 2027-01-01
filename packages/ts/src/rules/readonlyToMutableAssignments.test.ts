import { createRuleTesterTSConfig } from "@flint.fyi/typescript-language";

import rule from "./readonlyToMutableAssignments.ts";
import { ruleTester } from "./ruleTester.ts";

const jsxFiles = {
	"global.d.ts": `
declare namespace JSX {
    interface IntrinsicElements {
        card: { point: { x: number } };
    }
}
`,
	...createRuleTesterTSConfig({ jsx: "preserve" }),
};

ruleTester.describe(rule, {
	invalid: [
		{
			code: `
type MutableA = { a: string };
type ReadonlyA = { readonly a: string };

const mutate = (mutable: MutableA): void => {
    mutable.a = "whoops";
};

const readonlyA: ReadonlyA = { a: "readonly?" };
mutate(readonlyA);
`,
			snapshot: `
type MutableA = { a: string };
type ReadonlyA = { readonly a: string };

const mutate = (mutable: MutableA): void => {
    mutable.a = "whoops";
};

const readonlyA: ReadonlyA = { a: "readonly?" };
mutate(readonlyA);
       ~~~~~~~~~
       Property \`a\` is readonly in \`ReadonlyA\` but mutable in \`MutableA\`.
`,
		},
		{
			code: `
type Box<T> = { value: T };
type ImmutableBox<T> = { readonly value: T };

const immutable: ImmutableBox<string> = { value: "hello" };
const mutable: Box<string> = immutable;
`,
			snapshot: `
type Box<T> = { value: T };
type ImmutableBox<T> = { readonly value: T };

const immutable: ImmutableBox<string> = { value: "hello" };
const mutable: Box<string> = immutable;
                             ~~~~~~~~~
                             Property \`value\` is readonly in \`ImmutableBox<string>\` but mutable in \`Box<string>\`.
`,
		},
		{
			code: `
declare const source: { readonly value: number };
let target: { value: number };
target = source;
`,
			snapshot: `
declare const source: { readonly value: number };
let target: { value: number };
target = source;
         ~~~~~~
         Property \`value\` is readonly in \`{ readonly value: number; }\` but mutable in \`{ value: number; }\`.
`,
		},
		{
			code: `
declare const source: { readonly value: number };
function getTarget(): { value: number } {
    return source;
}
`,
			snapshot: `
declare const source: { readonly value: number };
function getTarget(): { value: number } {
    return source;
           ~~~~~~
           Property \`value\` is readonly in \`{ readonly value: number; }\` but mutable in \`{ value: number; }\`.
}
`,
		},
		{
			code: `
declare const source: { readonly value: number };
const getTarget = (): { value: number } => source;
`,
			snapshot: `
declare const source: { readonly value: number };
const getTarget = (): { value: number } => source;
                                           ~~~~~~
                                           Property \`value\` is readonly in \`{ readonly value: number; }\` but mutable in \`{ value: number; }\`.
`,
		},
		{
			code: `
declare const source: { readonly value: number };
async function getTarget(): Promise<{ value: number }> {
    return source;
}
`,
			snapshot: `
declare const source: { readonly value: number };
async function getTarget(): Promise<{ value: number }> {
    return source;
           ~~~~~~
           Property \`value\` is readonly in \`{ readonly value: number; }\` but mutable in \`{ value: number; }\`.
}
`,
		},
		{
			code: `
declare const source: { readonly value: number };
function* generate(): Generator<{ value: number }> {
    yield source;
}
`,
			snapshot: `
declare const source: { readonly value: number };
function* generate(): Generator<{ value: number }> {
    yield source;
          ~~~~~~
          Property \`value\` is readonly in \`{ readonly value: number; }\` but mutable in \`{ value: number; }\`.
}
`,
		},
		{
			code: `
declare const source: { readonly value: number };
function process(target: { value: number } = source) {}
`,
			snapshot: `
declare const source: { readonly value: number };
function process(target: { value: number } = source) {}
                                             ~~~~~~
                                             Property \`value\` is readonly in \`{ readonly value: number; }\` but mutable in \`{ value: number; }\`.
`,
		},
		{
			code: `
declare const source: { readonly value: number };
class Holder {
    target: { value: number } = source;
}
`,
			snapshot: `
declare const source: { readonly value: number };
class Holder {
    target: { value: number } = source;
                                ~~~~~~
                                Property \`value\` is readonly in \`{ readonly value: number; }\` but mutable in \`{ value: number; }\`.
}
`,
		},
		{
			code: `
declare const source: { readonly value: number };
class Holder {
    constructor(target: { value: number }) {}
}
new Holder(source);
`,
			snapshot: `
declare const source: { readonly value: number };
class Holder {
    constructor(target: { value: number }) {}
}
new Holder(source);
           ~~~~~~
           Property \`value\` is readonly in \`{ readonly value: number; }\` but mutable in \`{ value: number; }\`.
`,
		},
		{
			code: `
declare const source: { readonly value: number };
source satisfies { value: number };
`,
			snapshot: `
declare const source: { readonly value: number };
source satisfies { value: number };
~~~~~~
Property \`value\` is readonly in \`{ readonly value: number; }\` but mutable in \`{ value: number; }\`.
`,
		},
		{
			code: `
declare const condition: boolean;
declare const mutable: { value: number };
declare const readonly: { readonly value: number };
const target: { value: number } = condition ? mutable : readonly;
`,
			snapshot: `
declare const condition: boolean;
declare const mutable: { value: number };
declare const readonly: { readonly value: number };
const target: { value: number } = condition ? mutable : readonly;
                                                        ~~~~~~~~
                                                        Property \`value\` is readonly in \`{ readonly value: number; }\` but mutable in \`{ value: number; }\`.
`,
		},
		{
			code: `
declare const fallback: { value: number };
declare const readonly: { readonly value: number } | undefined;
const target: { value: number } = readonly ?? fallback;
`,
			snapshot: `
declare const fallback: { value: number };
declare const readonly: { readonly value: number } | undefined;
const target: { value: number } = readonly ?? fallback;
                                  ~~~~~~~~
                                  Property \`value\` is readonly in \`{ readonly value: number; }\` but mutable in \`{ value: number; }\`.
`,
		},
		{
			code: `
declare const condition: boolean;
declare const readonly: { readonly value: number };
const target: { value: number } | false = condition && readonly;
`,
			snapshot: `
declare const condition: boolean;
declare const readonly: { readonly value: number };
const target: { value: number } | false = condition && readonly;
                                                       ~~~~~~~~
                                                       Property \`value\` is readonly in \`{ readonly value: number; }\` but mutable in \`{ value: number; }\`.
`,
		},
		{
			code: `
declare const readonly: { readonly value: number } | undefined;
const target: { value: number } = readonly!;
`,
			snapshot: `
declare const readonly: { readonly value: number } | undefined;
const target: { value: number } = readonly!;
                                  ~~~~~~~~
                                  Property \`value\` is readonly in \`{ readonly value: number; }\` but mutable in \`{ value: number; }\`.
`,
		},
		{
			code: `
declare const source: { readonly value: number } | { value: number };
const target: { value: number } = source;
`,
			snapshot: `
declare const source: { readonly value: number } | { value: number };
const target: { value: number } = source;
                                  ~~~~~~
                                  Property \`value\` is readonly in \`{ readonly value: number; }\` but mutable in \`{ value: number; }\`.
`,
		},
		{
			code: `
declare const source: { readonly value: number };
const target: { value: number } | string = source;
`,
			snapshot: `
declare const source: { readonly value: number };
const target: { value: number } | string = source;
                                           ~~~~~~
                                           Property \`value\` is readonly in \`{ readonly value: number; }\` but mutable in \`{ value: number; }\`.
`,
		},
		{
			code: `
declare const source: { readonly value: number; readonly label: string };
const target: { value: number } & { readonly label: string } = source;
`,
			snapshot: `
declare const source: { readonly value: number; readonly label: string };
const target: { value: number } & { readonly label: string } = source;
                                                               ~~~~~~
                                                               Property \`value\` is readonly in \`{ readonly value: number; readonly label: string; }\` but mutable in \`{ value: number; }\`.
`,
		},
		{
			code: `
declare const source: { readonly value: number } & { label: string };
const target: { value: number; label: string } = source;
`,
			snapshot: `
declare const source: { readonly value: number } & { label: string };
const target: { value: number; label: string } = source;
                                                 ~~~~~~
                                                 Property \`value\` is readonly in \`{ readonly value: number; } & { label: string; }\` but mutable in \`{ value: number; label: string; }\`.
`,
		},
		{
			code: `
declare const source: { inner: { readonly value: number } };
const target: { inner: { value: number } } = source;
`,
			snapshot: `
declare const source: { inner: { readonly value: number } };
const target: { inner: { value: number } } = source;
                                             ~~~~~~
                                             Property \`value\` is readonly in \`{ readonly value: number; }\` but mutable in \`{ value: number; }\`.
`,
		},
		{
			code: `
declare const source: { readonly value: number }[];
const target: { value: number }[] = source;
`,
			snapshot: `
declare const source: { readonly value: number }[];
const target: { value: number }[] = source;
                                    ~~~~~~
                                    Property \`value\` is readonly in \`{ readonly value: number; }\` but mutable in \`{ value: number; }\`.
`,
		},
		{
			code: `
declare const source: Promise<{ readonly value: number }>;
const target: Promise<{ value: number }> = source;
`,
			snapshot: `
declare const source: Promise<{ readonly value: number }>;
const target: Promise<{ value: number }> = source;
                                           ~~~~~~
                                           Property \`value\` is readonly in \`{ readonly value: number; }\` but mutable in \`{ value: number; }\`.
`,
		},
		{
			code: `
declare const source: { readonly [key: string]: number };
const target: { [key: string]: number } = source;
`,
			snapshot: `
declare const source: { readonly [key: string]: number };
const target: { [key: string]: number } = source;
                                          ~~~~~~
                                          The \`string\` index signature is readonly in \`{ readonly [key: string]: number; }\` but mutable in \`{ [key: string]: number; }\`.
`,
		},
		{
			code: `
declare const source: { readonly [key: string]: number };
const target: { [key: number]: number } = source;
`,
			snapshot: `
declare const source: { readonly [key: string]: number };
const target: { [key: number]: number } = source;
                                          ~~~~~~
                                          The \`number\` index signature is readonly in \`{ readonly [key: string]: number; }\` but mutable in \`{ [key: number]: number; }\`.
`,
		},
		{
			code: `
declare const source: { first: { readonly value: number } };
const target: Record<string, { value: number }> = source;
`,
			snapshot: `
declare const source: { first: { readonly value: number } };
const target: Record<string, { value: number }> = source;
                                                  ~~~~~~
                                                  Property \`value\` is readonly in \`{ readonly value: number; }\` but mutable in \`{ value: number; }\`.
`,
		},
		{
			code: `
declare const source: { 0: { readonly value: number } };
const target: { [key: number]: { value: number } } = source;
`,
			snapshot: `
declare const source: { 0: { readonly value: number } };
const target: { [key: number]: { value: number } } = source;
                                                     ~~~~~~
                                                     Property \`value\` is readonly in \`{ readonly value: number; }\` but mutable in \`{ value: number; }\`.
`,
		},
		{
			code: `
class FixedPoint {
    get x() {
        return 5;
    }
}

function move(point: { x: number }) {
    point.x += 1;
}

move(new FixedPoint());
`,
			snapshot: `
class FixedPoint {
    get x() {
        return 5;
    }
}

function move(point: { x: number }) {
    point.x += 1;
}

move(new FixedPoint());
     ~~~~~~~~~~~~~~~~
     Property \`x\` is readonly in \`FixedPoint\` but mutable in \`{ x: number; }\`.
`,
		},
		{
			code: `
enum Direction {
    Up,
}
declare function setUp(target: { Up: Direction }): void;
setUp(Direction);
`,
			snapshot: `
enum Direction {
    Up,
}
declare function setUp(target: { Up: Direction }): void;
setUp(Direction);
      ~~~~~~~~~
      Property \`Up\` is readonly in \`typeof Direction\` but mutable in \`{ Up: Direction; }\`.
`,
		},
		{
			code: `
namespace Settings {
    export const limit = 1;
}
const target: { limit: number } = Settings;
`,
			snapshot: `
namespace Settings {
    export const limit = 1;
}
const target: { limit: number } = Settings;
                                  ~~~~~~~~
                                  Property \`limit\` is readonly in \`typeof Settings\` but mutable in \`{ limit: number; }\`.
`,
		},
		{
			code: `
const constant = { a: "hello", b: 42 } as const;
const target: { a: string; b: number } = constant;
`,
			snapshot: `
const constant = { a: "hello", b: 42 } as const;
const target: { a: string; b: number } = constant;
                                         ~~~~~~~~
                                         Property \`a\` is readonly in \`{ readonly a: "hello"; readonly b: 42; }\` but mutable in \`{ a: string; b: number; }\`.
`,
		},
		{
			code: `
declare function identity<const T>(value: T): T;
const result = identity({ a: "hello" });
const target: { a: string } = result;
`,
			snapshot: `
declare function identity<const T>(value: T): T;
const result = identity({ a: "hello" });
const target: { a: string } = result;
                              ~~~~~~
                              Property \`a\` is readonly in \`{ readonly a: "hello"; }\` but mutable in \`{ a: string; }\`.
`,
		},
		{
			code: `
const target: { x: number; y: number } = {
    get x() {
        return 1;
    },
    y: 2,
};
`,
			snapshot: `
const target: { x: number; y: number } = {
    get x() {
    ~~~~~~~~~
    Property \`x\` is readonly in \`{ readonly x: number; y: number; }\` but mutable in \`{ x: number; y: number; }\`.
        return 1;
        ~~~~~~~~~
    },
    ~
    y: 2,
};
`,
		},
		{
			code: `
declare const source: { readonly value: number };
const target: { label: string; inner: { value: number } } = {
    label: "",
    inner: source,
};
`,
			snapshot: `
declare const source: { readonly value: number };
const target: { label: string; inner: { value: number } } = {
    label: "",
    inner: source,
           ~~~~~~
           Property \`value\` is readonly in \`{ readonly value: number; }\` but mutable in \`{ value: number; }\`.
};
`,
		},
		{
			code: `
declare const source: { readonly value: number };
const target: { outer: { inner: { value: number } } } = {
    outer: { inner: source },
};
`,
			snapshot: `
declare const source: { readonly value: number };
const target: { outer: { inner: { value: number } } } = {
    outer: { inner: source },
                    ~~~~~~
                    Property \`value\` is readonly in \`{ readonly value: number; }\` but mutable in \`{ value: number; }\`.
};
`,
		},
		{
			code: `
declare const source: { readonly value: number };
const target: { value: number }[] = [source];
`,
			snapshot: `
declare const source: { readonly value: number };
const target: { value: number }[] = [source];
                                    ~~~~~~~~
                                    Property \`value\` is readonly in \`{ readonly value: number; }\` but mutable in \`{ value: number; }\`.
`,
		},
		{
			code: `
const handler: (value: { readonly count: number }) => void = (value: {
    count: number;
}) => {
    value.count += 1;
};
`,
			snapshot: `
const handler: (value: { readonly count: number }) => void = (value: {
                                                             ~~~~~~~~~
                                                             Property \`count\` is readonly in \`{ readonly count: number; }\` but mutable in \`{ count: number; }\`.
    count: number;
    ~~~~~~~~~~~~~~
}) => {
~~~~~~~
    value.count += 1;
    ~~~~~~~~~~~~~~~~~
};
~
`,
		},
		{
			code: `
declare function forEach(
    callback: (item: { readonly value: number }) => void,
): void;
const target: (callback: (item: { value: number }) => void) => void = forEach;
`,
			snapshot: `
declare function forEach(
    callback: (item: { readonly value: number }) => void,
): void;
const target: (callback: (item: { value: number }) => void) => void = forEach;
                                                                      ~~~~~~~
                                                                      Property \`value\` is readonly in \`{ readonly value: number; }\` but mutable in \`{ value: number; }\`.
`,
		},
		{
			code: `
interface Handler {
    handle(value: { readonly count: number; label: string }): void;
}
const handler: Handler = {
    handle(value: { count: number; readonly label: string }) {},
};
`,
			options: { strictMethodParameters: true },
			snapshot: `
interface Handler {
    handle(value: { readonly count: number; label: string }): void;
}
const handler: Handler = {
    handle(value: { count: number; readonly label: string }) {},
    ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~
    Property \`count\` is readonly in \`{ readonly count: number; label: string; }\` but mutable in \`{ count: number; readonly label: string; }\`.
};
`,
		},
		{
			code: `
function process<T extends { readonly value: number }>(source: T) {
    const target: { value: number } = source;
}
`,
			snapshot: `
function process<T extends { readonly value: number }>(source: T) {
    const target: { value: number } = source;
                                      ~~~~~~
                                      Property \`value\` is readonly in \`{ readonly value: number; }\` but mutable in \`{ value: number; }\`.
}
`,
		},
		{
			code: `
type Mutable<T> = { -readonly [P in keyof T]: T[P] };

function process<T>(mutable: Mutable<T>, plain: T, readonly: Readonly<T>) {
    mutable = plain;
    mutable = readonly;
    plain = readonly;
}
`,
			snapshot: `
type Mutable<T> = { -readonly [P in keyof T]: T[P] };

function process<T>(mutable: Mutable<T>, plain: T, readonly: Readonly<T>) {
    mutable = plain;
              ~~~~~
              Properties that are readonly in \`T\` are mutable in \`Mutable<T>\`.
    mutable = readonly;
              ~~~~~~~~
              Properties that are readonly in \`Readonly<T>\` are mutable in \`Mutable<T>\`.
    plain = readonly;
            ~~~~~~~~
            Properties that are readonly in \`Readonly<T>\` are mutable in \`T\`.
}
`,
		},
		{
			code: `
function process<T>(readonly: { readonly [K in keyof T]: T[K] }) {
    const plain: { [K in keyof T]: T[K] } = readonly;
}
`,
			snapshot: `
function process<T>(readonly: { readonly [K in keyof T]: T[K] }) {
    const plain: { [K in keyof T]: T[K] } = readonly;
                                            ~~~~~~~~
                                            Properties that are readonly in \`{ readonly [K in keyof T]: T[K]; }\` are mutable in \`{ [K in keyof T]: T[K]; }\`.
}
`,
		},
		{
			code: `
interface Base {
    x: number;
}

interface Derived extends Base {
    get x(): number;
}
`,
			snapshot: `
interface Base {
    x: number;
}

interface Derived extends Base {
    get x(): number;
        ~
        Property \`x\` is readonly in \`Derived\` but mutable in \`Base\`.
}
`,
		},
		{
			code: `
interface Base {
    x: number;
}

interface Derived extends Base {
    readonly x: number;
}
`,
			snapshot: `
interface Base {
    x: number;
}

interface Derived extends Base {
    readonly x: number;
             ~
             Property \`x\` is readonly in \`Derived\` but mutable in \`Base\`.
}
`,
		},
		{
			code: `
interface Point {
    x: number;
}

class FixedPoint implements Point {
    readonly x = 0;
}
`,
			snapshot: `
interface Point {
    x: number;
}

class FixedPoint implements Point {
    readonly x = 0;
             ~
             Property \`x\` is readonly in \`FixedPoint\` but mutable in \`Point\`.
}
`,
		},
		{
			code: `
interface Point {
    position: { x: number };
}

class FixedPoint implements Point {
    position: { readonly x: number } = { x: 0 };
}
`,
			snapshot: `
interface Point {
    position: { x: number };
}

class FixedPoint implements Point {
    position: { readonly x: number } = { x: 0 };
    ~~~~~~~~
    Property \`x\` is readonly in \`{ readonly x: number; }\` but mutable in \`{ x: number; }\`.
}
`,
		},
		{
			code: `
interface Point {
    x: number;
}

class FixedBase {
    readonly x = 0;
}

class FixedPoint extends FixedBase implements Point {}
`,
			snapshot: `
interface Point {
    x: number;
}

class FixedBase {
    readonly x = 0;
}

class FixedPoint extends FixedBase implements Point {}
                                              ~~~~~
                                              Property \`x\` is readonly in \`FixedPoint\` but mutable in \`Point\`.
`,
		},
		{
			code: `
class Base {
    static count = 0;
}

class Derived extends Base {
    static readonly count = 1;
}
`,
			snapshot: `
class Base {
    static count = 0;
}

class Derived extends Base {
    static readonly count = 1;
                    ~~~~~
                    Property \`count\` is readonly in \`typeof Derived\` but mutable in \`typeof Base\`.
}
`,
		},
		{
			code: `
interface Point {
    x: number;
}

const FixedPoint = class implements Point {
    readonly x = 0;
};
`,
			snapshot: `
interface Point {
    x: number;
}

const FixedPoint = class implements Point {
    readonly x = 0;
             ~
             Property \`x\` is readonly in \`FixedPoint\` but mutable in \`Point\`.
};
`,
		},
		{
			code: `
interface Source {
    each(callback: (item: { readonly value: number }) => void): void;
}
interface Target {
    each(callback: (item: { value: number }) => void): void;
}
declare const source: Source;
const target: Target = source;
`,
			snapshot: `
interface Source {
    each(callback: (item: { readonly value: number }) => void): void;
}
interface Target {
    each(callback: (item: { value: number }) => void): void;
}
declare const source: Source;
const target: Target = source;
                       ~~~~~~
                       Property \`value\` is readonly in \`{ readonly value: number; }\` but mutable in \`{ value: number; }\`.
`,
		},
		{
			code: `
declare const source: (...values: { value: number }[]) => void;
const target: (...values: { readonly value: number }[]) => void = source;
`,
			snapshot: `
declare const source: (...values: { value: number }[]) => void;
const target: (...values: { readonly value: number }[]) => void = source;
                                                                  ~~~~~~
                                                                  Property \`value\` is readonly in \`{ readonly value: number; }\` but mutable in \`{ value: number; }\`.
`,
		},
		{
			code: `
const base = { a: "hello" };
const target: { a: string } = { ...base } as const;
`,
			snapshot: `
const base = { a: "hello" };
const target: { a: string } = { ...base } as const;
                              ~~~~~~~~~~~
                              Property \`a\` is readonly in \`{ readonly a: string; }\` but mutable in \`{ a: string; }\`.
`,
		},
		{
			code: `
declare function freeze<T extends { a: string }>(value: T): Readonly<T>;
const frozen = freeze({ a: "hello" });
const target: { a: string } = frozen;
`,
			snapshot: `
declare function freeze<T extends { a: string }>(value: T): Readonly<T>;
const frozen = freeze({ a: "hello" });
const target: { a: string } = frozen;
                              ~~~~~~
                              Property \`a\` is readonly in \`Readonly<{ a: string; }>\` but mutable in \`{ a: string; }\`.
`,
		},
		{
			code: `
declare const key: unique symbol;
declare const source: { [key]: { readonly value: number } };
const target: { [key: symbol]: { value: number } } = source;
`,
			snapshot: `
declare const key: unique symbol;
declare const source: { [key]: { readonly value: number } };
const target: { [key: symbol]: { value: number } } = source;
                                                     ~~~~~~
                                                     Property \`value\` is readonly in \`{ readonly value: number; }\` but mutable in \`{ value: number; }\`.
`,
		},
		{
			code: `
declare const condition: boolean;
declare const mutable: { value: number };
declare const readonly: { readonly value: number };
const target: { inner: { value: number } } = {
    inner: condition ? mutable : readonly,
};
`,
			snapshot: `
declare const condition: boolean;
declare const mutable: { value: number };
declare const readonly: { readonly value: number };
const target: { inner: { value: number } } = {
    inner: condition ? mutable : readonly,
    ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~
    Property \`value\` is readonly in \`{ readonly value: number; }\` but mutable in \`{ value: number; }\`.
};
`,
		},
		{
			code: `
declare const source: { readonly value: number };
const target: { "inner-value": { value: number }; 0: { value: number } } = {
    "inner-value": source,
    0: source,
};
`,
			snapshot: `
declare const source: { readonly value: number };
const target: { "inner-value": { value: number }; 0: { value: number } } = {
    "inner-value": source,
                   ~~~~~~
                   Property \`value\` is readonly in \`{ readonly value: number; }\` but mutable in \`{ value: number; }\`.
    0: source,
};
`,
		},
		{
			code: `
declare const source: { readonly value: number };
const target: { 0: { value: number } } = {
    0: source,
};
`,
			snapshot: `
declare const source: { readonly value: number };
const target: { 0: { value: number } } = {
    0: source,
       ~~~~~~
       Property \`value\` is readonly in \`{ readonly value: number; }\` but mutable in \`{ value: number; }\`.
};
`,
		},
		{
			code: `
declare const source: Readonly<{ value: number }>;
const target: { value: number } = source;
`,
			snapshot: `
declare const source: Readonly<{ value: number }>;
const target: { value: number } = source;
                                  ~~~~~~
                                  Property \`value\` is readonly in \`Readonly<{ value: number; }>\` but mutable in \`{ value: number; }\`.
`,
		},
		{
			code: `
function process<T, U>(
    source: { [K in keyof (Readonly<T> & Readonly<U>)]: (T & U)[K] },
) {
    const target: { [K in keyof (T & U)]: (T & U)[K] } = source;
}
`,
			snapshot: `
function process<T, U>(
    source: { [K in keyof (Readonly<T> & Readonly<U>)]: (T & U)[K] },
) {
    const target: { [K in keyof (T & U)]: (T & U)[K] } = source;
                                                         ~~~~~~
                                                         Properties that are readonly in \`{ [K in keyof (Readonly<T> & Readonly<U>)]: (T & U)[K]; }\` are mutable in \`{ [K in keyof (T & U)]: (T & U)[K]; }\`.
}
`,
		},
		{
			code: `
interface ReadonlyParent {
    child: ReadonlyChild;
    readonly value: number;
}
interface ReadonlyChild {
    parent: ReadonlyParent;
}
interface MutableParent {
    child: MutableChild;
    value: number;
}
interface MutableChild {
    parent: MutableParent;
}
declare const parent: ReadonlyParent;
const mutableParent: MutableParent = parent;
const mutableChild: MutableChild = parent.child;
`,
			snapshot: `
interface ReadonlyParent {
    child: ReadonlyChild;
    readonly value: number;
}
interface ReadonlyChild {
    parent: ReadonlyParent;
}
interface MutableParent {
    child: MutableChild;
    value: number;
}
interface MutableChild {
    parent: MutableParent;
}
declare const parent: ReadonlyParent;
const mutableParent: MutableParent = parent;
                                     ~~~~~~
                                     Property \`value\` is readonly in \`ReadonlyParent\` but mutable in \`MutableParent\`.
const mutableChild: MutableChild = parent.child;
                                   ~~~~~~~~~~~~
                                   Property \`value\` is readonly in \`ReadonlyParent\` but mutable in \`MutableParent\`.
`,
		},
		{
			code: `
interface Reducer<T> {
    reduce: (callback: (value: T) => T) => void;
}
declare const source: Reducer<{ id: string }>;
const target: Reducer<{ readonly id: string }> = source;
`,
			snapshot: `
interface Reducer<T> {
    reduce: (callback: (value: T) => T) => void;
}
declare const source: Reducer<{ id: string }>;
const target: Reducer<{ readonly id: string }> = source;
                                                 ~~~~~~
                                                 Property \`id\` is readonly in \`{ readonly id: string; }\` but mutable in \`{ id: string; }\`.
`,
		},
		{
			code: `
declare const source: Map<string, { id: string }>;
const target: Map<string, { readonly id: string }> = source;
`,
			options: { strictMethodParameters: true },
			snapshot: `
declare const source: Map<string, { id: string }>;
const target: Map<string, { readonly id: string }> = source;
                                                     ~~~~~~
                                                     Property \`id\` is readonly in \`{ readonly id: string; }\` but mutable in \`{ id: string; }\`.
`,
		},
		{
			code: `
interface Handler {
    handle(value: { readonly count: number }): void;
}
const handler: Handler = {
    handle(value: { count: number }) {
        value.count += 1;
    },
};
`,
			options: { strictMethodParameters: true },
			snapshot: `
interface Handler {
    handle(value: { readonly count: number }): void;
}
const handler: Handler = {
    handle(value: { count: number }) {
    ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~
    Property \`count\` is readonly in \`{ readonly count: number; }\` but mutable in \`{ count: number; }\`.
        value.count += 1;
        ~~~~~~~~~~~~~~~~~
    },
    ~
};
`,
		},
		{
			code: `
interface Handler {
    handle: (value: { readonly count: number }) => void;
}
const handler: Handler = {
    handle(value: { count: number }) {},
};
`,
			snapshot: `
interface Handler {
    handle: (value: { readonly count: number }) => void;
}
const handler: Handler = {
    handle(value: { count: number }) {},
    ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~
    Property \`count\` is readonly in \`{ readonly count: number; }\` but mutable in \`{ count: number; }\`.
};
`,
		},
		{
			code: `
declare const source: { id: string }[];
const target: { readonly id: string }[] = source;
`,
			options: { invariantArrays: true },
			snapshot: `
declare const source: { id: string }[];
const target: { readonly id: string }[] = source;
                                          ~~~~~~
                                          Property \`id\` is readonly in \`{ readonly id: string; }\` but mutable in \`{ id: string; }\`.
`,
		},
		{
			code: `
declare const source: [{ id: string }];
const target: [{ readonly id: string }] = source;
`,
			options: { invariantArrays: true },
			snapshot: `
declare const source: [{ id: string }];
const target: [{ readonly id: string }] = source;
                                          ~~~~~~
                                          Property \`id\` is readonly in \`{ readonly id: string; }\` but mutable in \`{ id: string; }\`.
`,
		},
		{
			code: `
declare const item: { id: string };
const items = [item];
const target: { readonly id: string }[] = items;
`,
			options: { invariantArrays: true },
			snapshot: `
declare const item: { id: string };
const items = [item];
const target: { readonly id: string }[] = items;
                                          ~~~~~
                                          Property \`id\` is readonly in \`{ readonly id: string; }\` but mutable in \`{ id: string; }\`.
`,
		},
		{
			code: `
interface Box<T> {
    items: T[];
}
declare const source: Box<{ id: string }>;
const target: Box<{ readonly id: string }> = source;
`,
			options: { invariantArrays: true },
			snapshot: `
interface Box<T> {
    items: T[];
}
declare const source: Box<{ id: string }>;
const target: Box<{ readonly id: string }> = source;
                                             ~~~~~~
                                             Property \`id\` is readonly in \`{ readonly id: string; }\` but mutable in \`{ id: string; }\`.
`,
		},
		{
			code: `
declare const source: { readonly x: number };
const element = <card point={source} />;
`,
			fileName: "file.tsx",
			files: jsxFiles,
			snapshot: `
declare const source: { readonly x: number };
const element = <card point={source} />;
                             ~~~~~~
                             Property \`x\` is readonly in \`{ readonly x: number; }\` but mutable in \`{ x: number; }\`.
`,
		},
	],
	valid: [
		`declare const source: { value: number }; const target: { value: number } = source;`,
		`declare const source: { value: number }; const target: { readonly value: number } = source;`,
		`declare const source: { readonly value: number }; const target: { readonly value: number } = source;`,
		`declare const source: { readonly value: number }; const target: { value: number } = source as { value: number };`,
		`declare const source: { readonly value: number }; const target: { value: number } = { ...source };`,
		`declare const source: { readonly value: number }; const target: unknown = source;`,
		`declare const source: { readonly value: number }; const target: object = source;`,
		`declare const source: { readonly value: number }; const target: { value: number } | { readonly value: number } = source;`,
		`declare const source: { readonly value: number }; const target: { value: number } | object = source;`,
		`declare const source: string; const target: { length: number } | string = source;`,
		`declare const source: { readonly value: number }; const { value } = source;`,
		`declare const source: { readonly value: number }; let value: number; ({ value } = source);`,
		`declare const source: { readonly value: number }; const target = source;`,
		`declare const source: { readonly value: number }; function getTarget() { return source; }`,
		`declare const source: { readonly value: number }; const values: { readonly value: number }[] = [source];`,
		`declare const source: { readonly value: number } & { value: number }; const target: { value: number } = source;`,
		`declare const source: { readonly method: () => void }; const target: { method(): void } = source;`,
		`declare const source: { readonly [key: string]: number }; const target: { readonly [key: string]: number } = source;`,
		`declare const source: { readonly first: number }; const target: { [key: string]: number } = source;`,
		`declare const source: { get value(): number; set value(value: number) }; const target: { value: number } = source;`,
		`const target: { a: string; b: number } = { a: "hello", b: 42 } as const;`,
		`declare function identity<const T extends { [key: string]: string }>(value: T): T; const result = identity({ a: "hello" }); const target: { a: string } = result;`,
		`const target: { readonly a: "hello" } = { a: "hello" } as const;`,
		`const target: { inner: { value: number } } = { inner: { value: 1 } as const };`,
		`declare function identity<const T>(value: T): T; const target: { a: string } = identity({ a: "hello" });`,
		`declare function identity<const T extends { a: string }>(value: T): T; const result = identity({ a: "hello" }); const target: { a: string } = result;`,
		`declare function process(callback: (value: { readonly count: number }) => void): void; process((value) => {});`,
		`const handler: (value: { count: number }) => void = (value: { readonly count: number }) => {};`,
		`declare function forEach(callback: (item: { value: number }) => void): void; const target: (callback: (item: { readonly value: number }) => void) => void = forEach;`,
		`interface Handler { handle(value: { count: number }): void } const handler: Handler = { handle(value: { readonly count: number }) {} };`,
		`function process<T>(mutable: { -readonly [P in keyof T]: T[P] }, plain: T, readonly: Readonly<T>) { plain = mutable; readonly = mutable; readonly = plain; }`,
		`function process<T extends { value: number }>(source: T) { const target: { value: number } = source; }`,
		`declare const source: Promise<{ value: number }>; const target: Promise<{ readonly value: number }> = source;`,
		`interface Base { readonly x: number } interface Derived extends Base { x: number }`,
		`interface Base { x: number } interface Derived extends Base { get x(): number; set x(value: number) }`,
		`interface Base { method(): void } interface Derived extends Base { readonly method: () => void }`,
		`class Base { x = 0 } class Derived extends Base { declare x: number }`,
		`class Base { static count = 0 } class Derived extends Base {}`,
		`interface Point { readonly x: number } class FixedPoint implements Point { readonly x = 0 }`,
		{
			code: `interface Source { filter(predicate: (item: { readonly value: number }) => item is { readonly value: 1 }): void } interface Target { filter(predicate: (item: { value: number }) => item is { readonly value: 1 }): void } declare const source: Source; const target: Target = source;`,
			files: createRuleTesterTSConfig({ strictFunctionTypes: false }),
		},
		{
			code: `interface Source { each(callback: (item: { readonly value: number }) => void): void } interface Target { each(callback?: (item: { value: number }) => void): void } declare const source: Source; const target: Target = source;`,
			files: createRuleTesterTSConfig({ strictFunctionTypes: false }),
		},
		`class Base { constructor(value: { value: number; readonly label: string }) {} } class Derived extends Base { constructor(value: { readonly value: number; label: string }) { super({ value: 0, label: "" }); } }`,
		`declare const source: { readonly [key: string]: number; [key: number]: number }; const target: { [key: number]: number } = source;`,
		`declare const key: unique symbol; declare const source: { [key]: { readonly value: number } }; const target: { [key: string]: { value: number } } = source;`,
		`declare const source: { value: number } & { readonly [key: string]: number }; const target: { [key: string]: number } = source;`,
		`const target: { method: () => void } = { method() {} } as const;`,
		`const a = "hello"; const target: { a: string } = { a } as const;`,
		`declare function identity<const T extends { [key: number]: string }>(value: T): T; const result = identity({ 0: "hello" }); const target: { 0: string } = result;`,
		`declare function identity<const T extends { a: string }>(value: T): T; declare function merge<A, B>(first: A, second: B): A & B; declare const other: { readonly a: string; count: number }; const merged = merge(identity({ a: "hello" }), other); const target: { a: string; count: number } = merged;`,
		{
			code: `const handler: (value: { readonly count: number }) => void = (value: { count: number }) => {};`,
			files: createRuleTesterTSConfig({ strictFunctionTypes: false }),
		},
		{
			code: `interface Reducer<T> { reduce(callback: (value: T) => T): void } declare const source: Reducer<{ id: string }>; const target: Reducer<{ readonly id: string }> = source;`,
			files: createRuleTesterTSConfig({ strictFunctionTypes: false }),
		},
		{
			code: `declare const source: { each(callback: (value: { id: string }) => { id: string }): void }; const target: { each(callback: (value: { readonly id: string }) => { readonly id: string }): void } = source;`,
			files: createRuleTesterTSConfig({ strictFunctionTypes: false }),
		},
		`declare const source: Map<string, { id: string }>; const target: Map<string, { readonly id: string }> = source;`,
		`interface Handler { handle(value: { readonly count: number }): void } const handler: Handler = { handle: (value: { count: number }) => {} };`,
		{
			code: `declare const source: Map<string, { id: string }>; const target: Map<string, { readonly id: string }> = source;`,
			files: createRuleTesterTSConfig({ strictFunctionTypes: false }),
			options: { strictMethodParameters: true },
		},
		`class Store { add(item: { readonly id: string }): void {} } const store: Store = { add(item: { id: string }) {} };`,
		`class Box { constructor(value: { readonly id: string }) {} } declare const source: new (value: { id: string }) => Box; const target: typeof Box = source;`,
		`declare const source: { id: string }[]; const target: { readonly id: string }[] = source;`,
		`interface Box<T> { items: T[] } declare const source: Box<{ id: string }>; const target: Box<{ readonly id: string }> = source;`,
		{
			code: `declare const item: { id: string }; const target: { readonly id: string }[] = [item];`,
			options: { invariantArrays: true },
		},
		{
			code: `interface Box<T> { items: readonly T[] } declare const source: Box<{ id: string }>; const target: Box<{ readonly id: string }> = source;`,
			options: { invariantArrays: true },
		},
		{
			code: `declare const source: string[][]; const target: (string | string[])[] = source;`,
			options: { invariantArrays: true },
		},
		{
			code: `declare const source: { id: string }[]; const target: readonly { readonly id: string }[] = source;`,
			options: { invariantArrays: true },
		},
		{
			code: `declare const source: [{ id: string }]; const target: readonly [{ readonly id: string }] = source;`,
			options: { invariantArrays: true },
		},
		{
			code: `
declare const source: { x: number };
const element = <card point={source} />;
`,
			fileName: "file.tsx",
			files: jsxFiles,
		},
	],
});
