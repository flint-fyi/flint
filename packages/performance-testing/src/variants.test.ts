import { describe, expect, it } from "vitest";

import { createVariants } from "./variants.ts";

describe(createVariants, () => {
	it("selects and expects each typescript-eslint backend when created", () => {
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
		]);
	});

	it("uses each checkout's own workspace when there are several", () => {
		const actual = createVariants(["flint", "flint@main"]).slice(3);

		expect(actual).toEqual([
			{ linter: "flint", name: "flint", workspace: "flint" },
			{ linter: "flint", name: "flint@main", workspace: "flint@main" },
		]);
	});
});
