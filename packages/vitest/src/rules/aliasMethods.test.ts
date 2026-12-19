import { ruleTester } from "../ruleTester.ts";
import rule from "./aliasMethods.ts";

ruleTester.describe(rule, {
	invalid: [
		{
			code: `
declare const mock: () => void;
expect(mock).lastCalledWith(1);
`,
			output: `
declare const mock: () => void;
expect(mock).toHaveBeenLastCalledWith(1);
`,
			snapshot: `
declare const mock: () => void;
expect(mock).lastCalledWith(1);
             ~~~~~~~~~~~~~~
             Prefer the canonical \`toHaveBeenLastCalledWith()\` matcher over its \`lastCalledWith()\` alias.
`,
		},
		{
			code: `
declare const mock: () => void;
expect(mock).lastReturnedWith(1);
`,
			output: `
declare const mock: () => void;
expect(mock).toHaveLastReturnedWith(1);
`,
			snapshot: `
declare const mock: () => void;
expect(mock).lastReturnedWith(1);
             ~~~~~~~~~~~~~~~~
             Prefer the canonical \`toHaveLastReturnedWith()\` matcher over its \`lastReturnedWith()\` alias.
`,
		},
		{
			code: `
declare const mock: () => void;
expect(mock).nthCalledWith(1, 2);
`,
			output: `
declare const mock: () => void;
expect(mock).toHaveBeenNthCalledWith(1, 2);
`,
			snapshot: `
declare const mock: () => void;
expect(mock).nthCalledWith(1, 2);
             ~~~~~~~~~~~~~
             Prefer the canonical \`toHaveBeenNthCalledWith()\` matcher over its \`nthCalledWith()\` alias.
`,
		},
		{
			code: `
declare const mock: () => void;
expect(mock).nthReturnedWith(1, 2);
`,
			output: `
declare const mock: () => void;
expect(mock).toHaveNthReturnedWith(1, 2);
`,
			snapshot: `
declare const mock: () => void;
expect(mock).nthReturnedWith(1, 2);
             ~~~~~~~~~~~~~~~
             Prefer the canonical \`toHaveNthReturnedWith()\` matcher over its \`nthReturnedWith()\` alias.
`,
		},
		{
			code: `
declare const mock: () => void;
expect(mock).toBeCalled();
`,
			output: `
declare const mock: () => void;
expect(mock).toHaveBeenCalled();
`,
			snapshot: `
declare const mock: () => void;
expect(mock).toBeCalled();
             ~~~~~~~~~~
             Prefer the canonical \`toHaveBeenCalled()\` matcher over its \`toBeCalled()\` alias.
`,
		},
		{
			code: `
declare const mock: () => void;
expect(mock).toBeCalledTimes(1);
`,
			output: `
declare const mock: () => void;
expect(mock).toHaveBeenCalledTimes(1);
`,
			snapshot: `
declare const mock: () => void;
expect(mock).toBeCalledTimes(1);
             ~~~~~~~~~~~~~~~
             Prefer the canonical \`toHaveBeenCalledTimes()\` matcher over its \`toBeCalledTimes()\` alias.
`,
		},
		{
			code: `
declare const mock: () => void;
expect(mock).toBeCalledWith(1);
`,
			output: `
declare const mock: () => void;
expect(mock).toHaveBeenCalledWith(1);
`,
			snapshot: `
declare const mock: () => void;
expect(mock).toBeCalledWith(1);
             ~~~~~~~~~~~~~~
             Prefer the canonical \`toHaveBeenCalledWith()\` matcher over its \`toBeCalledWith()\` alias.
`,
		},
		{
			code: `
declare const mock: () => void;
expect(mock).toReturn();
`,
			output: `
declare const mock: () => void;
expect(mock).toHaveReturned();
`,
			snapshot: `
declare const mock: () => void;
expect(mock).toReturn();
             ~~~~~~~~
             Prefer the canonical \`toHaveReturned()\` matcher over its \`toReturn()\` alias.
`,
		},
		{
			code: `
declare const mock: () => void;
expect(mock).toReturnTimes(1);
`,
			output: `
declare const mock: () => void;
expect(mock).toHaveReturnedTimes(1);
`,
			snapshot: `
declare const mock: () => void;
expect(mock).toReturnTimes(1);
             ~~~~~~~~~~~~~
             Prefer the canonical \`toHaveReturnedTimes()\` matcher over its \`toReturnTimes()\` alias.
`,
		},
		{
			code: `
declare const mock: () => void;
expect(mock).toReturnWith(1);
`,
			output: `
declare const mock: () => void;
expect(mock).toHaveReturnedWith(1);
`,
			snapshot: `
declare const mock: () => void;
expect(mock).toReturnWith(1);
             ~~~~~~~~~~~~
             Prefer the canonical \`toHaveReturnedWith()\` matcher over its \`toReturnWith()\` alias.
`,
		},
		{
			code: `
declare const fn: () => void;
expect(fn).toThrowError();
`,
			output: `
declare const fn: () => void;
expect(fn).toThrow();
`,
			snapshot: `
declare const fn: () => void;
expect(fn).toThrowError();
           ~~~~~~~~~~~~
           Prefer the canonical \`toThrow()\` matcher over its \`toThrowError()\` alias.
`,
		},
		{
			code: `
declare const mock: () => void;
expect(mock).not.toBeCalled();
`,
			output: `
declare const mock: () => void;
expect(mock).not.toHaveBeenCalled();
`,
			snapshot: `
declare const mock: () => void;
expect(mock).not.toBeCalled();
                 ~~~~~~~~~~
                 Prefer the canonical \`toHaveBeenCalled()\` matcher over its \`toBeCalled()\` alias.
`,
		},
		{
			code: `
declare const promise: Promise<void>;
await expect(promise).rejects.toThrowError();
`,
			output: `
declare const promise: Promise<void>;
await expect(promise).rejects.toThrow();
`,
			snapshot: `
declare const promise: Promise<void>;
await expect(promise).rejects.toThrowError();
                              ~~~~~~~~~~~~
                              Prefer the canonical \`toThrow()\` matcher over its \`toThrowError()\` alias.
`,
		},
		{
			code: `
declare const mock: () => void;
expect.soft(mock).toBeCalled();
`,
			output: `
declare const mock: () => void;
expect.soft(mock).toHaveBeenCalled();
`,
			snapshot: `
declare const mock: () => void;
expect.soft(mock).toBeCalled();
                  ~~~~~~~~~~
                  Prefer the canonical \`toHaveBeenCalled()\` matcher over its \`toBeCalled()\` alias.
`,
		},
		{
			code: `
declare const mock: () => void;
expect(mock)["toBeCalled"]();
`,
			output: `
declare const mock: () => void;
expect(mock)["toHaveBeenCalled"]();
`,
			snapshot: `
declare const mock: () => void;
expect(mock)["toBeCalled"]();
             ~~~~~~~~~~~~
             Prefer the canonical \`toHaveBeenCalled()\` matcher over its \`toBeCalled()\` alias.
`,
		},
		{
			code: `
declare const mock: () => void;
expect(mock)['toBeCalled']();
`,
			output: `
declare const mock: () => void;
expect(mock)['toHaveBeenCalled']();
`,
			snapshot: `
declare const mock: () => void;
expect(mock)['toBeCalled']();
             ~~~~~~~~~~~~
             Prefer the canonical \`toHaveBeenCalled()\` matcher over its \`toBeCalled()\` alias.
`,
		},
	],
	valid: [
		`
declare const mock: () => void;
expect(mock).toHaveBeenCalled();
`,
		`
declare const mock: () => void;
expect(mock).toHaveBeenCalledTimes(1);
`,
		`
declare const fn: () => void;
expect(fn).toThrow();
`,
		`
declare const mock: () => void;
expect(mock).not.toHaveBeenCalled();
`,
		`
declare const mock: { toBeCalled(): void };
mock.toBeCalled();
`,
		`
declare const mock: () => void;
declare function notExpect(value: unknown): { toBeCalled(): void };
notExpect(mock).toBeCalled();
`,
		`
declare const mock: () => void;
declare const matcherName: "toBeCalled";
expect(mock)[matcherName]();
`,
		`
declare const mock: () => void;
expect(mock).toBeCalled;
`,
	],
});
