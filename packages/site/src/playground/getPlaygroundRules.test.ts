import { describe, expect, it } from "vitest";

import { getPlaygroundRules } from "./getPlaygroundRules.ts";
import { playgroundPlugins } from "./playgroundPlugins.ts";

const { json } = playgroundPlugins;

describe(getPlaygroundRules, () => {
	it("returns the rules of each enabled preset", () => {
		expect(
			getPlaygroundRules(json, { presets: ["logical"], rules: {} }),
		).toEqual(json.presets.logical);
	});

	it("returns individually set rules after presets, so they take priority", () => {
		expect(
			getPlaygroundRules(json, {
				presets: ["logical"],
				rules: { keyDuplicates: false },
			}),
		).toEqual([
			...json.presets.logical,
			{ options: false, rule: json.rulesById.get("keyDuplicates") },
		]);
	});

	it("skips presets and rules the plugin doesn't have", () => {
		expect(
			getPlaygroundRules(json, {
				presets: ["removedPreset"],
				rules: { removedRule: true },
			}),
		).toEqual([]);
	});
});
