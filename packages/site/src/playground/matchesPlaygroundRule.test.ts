import { describe, expect, it } from "vitest";

import { matchesPlaygroundRule } from "./matchesPlaygroundRule.ts";
import type { PlaygroundRule } from "./types.ts";

const rule: PlaygroundRule = {
	description: "Reports calling a value of type `any`.",
	id: "anyCalls",
	presets: ["logical", "logicalStrict"],
};

describe(matchesPlaygroundRule, () => {
	it.each([
		["", true],
		["  ", true],
		["TS/any", true],
		["anycalls", true],
		["any calls", true],
		["calls any", true],
		["value of type", true],
		["logicalStrict", true],
		["calls stylistic", false],
		["json/any", false],
	])("matches %j: %j", (search, expected) => {
		expect(matchesPlaygroundRule("ts", rule, search)).toBe(expected);
	});
});
