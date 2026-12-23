import { describe, expect, it } from "vitest";

import { createOxlintConfigFile } from "./createOxlintConfigFile.ts";
import { selectComparedRules } from "./rules.ts";

describe(createOxlintConfigFile, () => {
	it("only enables the given rule when there is one", () => {
		expect(createOxlintConfigFile(1)).toEqual({
			categories: { correctness: "off" },
			ignorePatterns: ["node_modules", "*.config.*"],
			options: { typeAware: true },
			plugins: ["typescript"],
			rules: { "typescript/no-for-in-array": "error" },
		});
	});

	it("enables each rule with ESLint's options when given a set", () => {
		const actual = createOxlintConfigFile("many-oxlint");

		expect(actual).toMatchObject({
			plugins: ["eslint", "import", "typescript", "unicorn"],
			rules: Object.fromEntries(
				selectComparedRules("many-oxlint").map(({ oxlint = "" }) => [
					oxlint,
					oxlint === "eslint/one-var" ? ["error", "never"] : "error",
				]),
			),
		});
	});

	it("returns undefined when Oxlint lacks some of the rules", () => {
		expect(createOxlintConfigFile("many")).toBeUndefined();
	});
});
