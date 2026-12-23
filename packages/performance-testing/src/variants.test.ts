import { describe, expect, it } from "vitest";

import { createVariants, nativeProcessNames } from "./variants.ts";

describe(createVariants, () => {
	it("expects each linter's own native process when created", () => {
		const actual = createVariants([]).map(
			({ childNames, environment, workspace }) => [
				environment?.TYPESCRIPT_ESLINT_EXPERIMENTAL_BACKEND,
				childNames,
				workspace,
			],
		);

		expect(actual).toEqual([
			["", [], "eslint"],
			["tsgo", ["tsc"], "eslint"],
			["tsrs", ["tsrs"], "eslint"],
			[undefined, ["tsgolint"], "oxlint"],
		]);
	});

	it("only uses known native processes when variants expect some", () => {
		const expected = createVariants([]).flatMap(
			({ childNames = [] }) => childNames,
		);

		expect(nativeProcessNames).toEqual(expect.arrayContaining(expected));
	});

	it("only measures ESLint and Flint when nothing else is asked for", () => {
		const actual = createVariants(["flint"])
			.filter(({ optional }) => !optional)
			.map(({ name }) => name);

		expect(actual).toEqual(["tseslint", "flint"]);
	});

	it("uses each checkout's own workspace when there are several", () => {
		const actual = createVariants(["flint", "flint@main"]).slice(4);

		expect(actual).toEqual([
			{ linter: "flint", name: "flint", workspace: "flint" },
			{ linter: "flint", name: "flint@main", workspace: "flint@main" },
		]);
	});
});
