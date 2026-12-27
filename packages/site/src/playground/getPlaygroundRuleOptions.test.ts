import { describe, expect, it } from "vitest";

import { getPlaygroundRuleOptions } from "./getPlaygroundRuleOptions.ts";

describe(getPlaygroundRuleOptions, () => {
	it("returns no options for a rule without any", () => {
		expect(getPlaygroundRuleOptions({})).toEqual([]);
	});

	it("describes each kind of option, in alphabetical order", () => {
		expect(
			getPlaygroundRuleOptions({
				allow: { default: false, type: "boolean" },
				either: {
					anyOf: [{ type: "boolean" }, { const: "some", type: "string" }],
				},
				limit: { default: 3, type: "integer" },
				mixed: {
					anyOf: [{ type: "boolean" }, { type: "object" }],
				},
				names: { default: [], items: { type: "string" }, type: "array" },
				shape: { properties: { deep: { type: "boolean" } }, type: "object" },
				style: {
					default: "a",
					description: "Which style.",
					enum: ["a", "b"],
					type: "string",
				},
			}),
		).toEqual([
			{ default: false, kind: "boolean", name: "allow" },
			{ choices: [true, false, "some"], kind: "choice", name: "either" },
			{ default: 3, kind: "number", name: "limit" },
			{ kind: "json", name: "mixed" },
			{ default: [], kind: "strings", name: "names" },
			{ kind: "json", name: "shape" },
			{
				choices: ["a", "b"],
				default: "a",
				description: "Which style.",
				kind: "choice",
				name: "style",
			},
		]);
	});

	it("edits an option without a described schema as JSON", () => {
		expect(getPlaygroundRuleOptions({ custom: {} })).toEqual([
			{ kind: "json", name: "custom" },
		]);
	});
});
