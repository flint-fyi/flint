import { describe, expect, it } from "vitest";

import { getPlaygroundRules } from "./getPlaygroundRules.ts";
import { playgroundPluginLoaders } from "./playgroundPlugins.ts";

const json = await playgroundPluginLoaders.json();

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

	it("passes a rule's options along", () => {
		expect(
			getPlaygroundRules(json, {
				presets: [],
				rules: { keyNormalization: { form: "NFD" } },
			}),
		).toEqual([
			{
				options: { form: "NFD" },
				rule: json.rulesById.get("keyNormalization"),
			},
		]);
	});

	it("says which rule's options aren't valid", () => {
		expect(() =>
			getPlaygroundRules(json, {
				presets: [],
				rules: { keyNormalization: { form: "ABC" } },
			}),
		).toThrow(
			'The options for keyNormalization in JSON aren\'t valid. form: Invalid option: expected one of "NFC"|"NFD"|"NFKC"|"NFKD"',
		);
	});

	it("turns on a rule without options when its setting has some", () => {
		expect(
			getPlaygroundRules(json, {
				presets: [],
				rules: { valueSafety: { style: "generic" } },
			}),
		).toEqual([{ options: true, rule: json.rulesById.get("valueSafety") }]);
	});

	it("skips presets and rules the plugin doesn't have", () => {
		expect(
			getPlaygroundRules(json, {
				presets: ["removedPreset"],
				rules: { removedRule: true },
			}),
		).toEqual([]);
	});

	it("says what went wrong when options can't be checked at all", () => {
		const rule = json.rulesById.get("keyNormalization");
		if (!rule) {
			throw new Error("Expected the JSON plugin to have keyNormalization.");
		}

		expect(() =>
			getPlaygroundRules(
				{
					...json,
					rulesById: new Map([
						[
							"keyNormalization",
							{
								...rule,
								options: {
									get "~standard"(): never {
										throw new Error("Broken schema.");
									},
								},
							},
						],
					]),
				},
				{ presets: [], rules: { keyNormalization: { form: "NFD" } } },
			),
		).toThrow(
			"The options for keyNormalization in JSON aren't valid. Error: Broken schema.",
		);
	});
});
