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
				oxlint: "typescript/no-deprecated",
				preset: "logical",
			},
		]);
	});

	it("keeps every rule that Oxlint has when selecting its version of a set", () => {
		const actual = selectComparedRules("many-oxlint");

		expect(actual).toEqual(
			selectComparedRules("many").filter(({ oxlint }) => oxlint),
		);
		expect(new Set(actual.map(({ oxlint }) => oxlint)).size).toBe(
			actual.length,
		);
	});

	it.each([
		["the same plugin", "impliedEvals", "typescript/no-implied-eval"],
		["a core rule", "nestedStandaloneIfs", "eslint/no-lonely-if"],
		["another plugin", "defaultParameterLast", "eslint/default-param-last"],
		["only a different rule", "charAtComparisons", undefined],
		["a rule just for JavaScript", "getterReturns", undefined],
		["a rule that checks less", "arrayIncludesMethods", undefined],
		["a rule that only checks by default", "tsComments", undefined],
		["a rule that checks something else", "arrayLoops", undefined],
		[
			"a rule that checks another way to write it",
			"arrayExistenceChecksConsistency",
			undefined,
		],
	])(
		"selects the matching Oxlint rule when it's from %s",
		(_, flint, expected) => {
			expect(selectComparedRules(flint)[0]?.oxlint).toBe(expected);
		},
	);

	it("throws when the name isn't a set or a compared rule", () => {
		expect(() => selectComparedRules("toString")).toThrow(
			"Unknown rules: toString.",
		);
	});
});
