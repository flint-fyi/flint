import { describe, expect, it } from "vitest";

import { selectComparedRules } from "./rules.ts";

describe(selectComparedRules, () => {
	it("splits many into common and extra when selecting sets", () => {
		expect(
			[
				...selectComparedRules("common"),
				...selectComparedRules("extra"),
			].toSorted((a, b) => a.flint.localeCompare(b.flint)),
		).toEqual(selectComparedRules("many"));
	});

	it("selects one rule when given its Flint name", () => {
		expect(selectComparedRules("deprecated")).toEqual([
			{
				eslint: "@typescript-eslint/no-deprecated",
				flint: "deprecated",
				preset: "logical",
			},
		]);
	});

	it("throws when the name isn't a set or a compared rule", () => {
		expect(() => selectComparedRules("toString")).toThrow(
			"Unknown rules: toString.",
		);
	});
});
