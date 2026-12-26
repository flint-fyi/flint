import { describe, expect, it } from "vitest";

import {
	clearPlaygroundRule,
	defaultPlaygroundConfig,
	isDefaultPlaygroundConfig,
	isPlaygroundRuleEnabled,
	parsePlaygroundConfig,
	setPlaygroundPreset,
	setPlaygroundRule,
} from "./playgroundConfig.ts";
import type { PlaygroundRule } from "./types.ts";

const logicalRule: PlaygroundRule = {
	description: "Reports debugger statements.",
	id: "debuggerStatements",
	presets: ["logical", "logicalStrict"],
};
const strictRule: PlaygroundRule = {
	description: "Reports empty functions.",
	id: "emptyFunctions",
	presets: ["stylisticStrict"],
};

describe(clearPlaygroundRule, () => {
	it("removes a rule's own setting and keeps the others", () => {
		expect(
			clearPlaygroundRule(
				{
					...defaultPlaygroundConfig,
					ts: {
						presets: [],
						rules: { debuggerStatements: false, emptyFunctions: true },
					},
				},
				"ts",
				"debuggerStatements",
			).ts,
		).toEqual({ presets: [], rules: { emptyFunctions: true } });
	});
});

describe(isDefaultPlaygroundConfig, () => {
	it("returns true for the default presets in another order", () => {
		expect(
			isDefaultPlaygroundConfig({
				...defaultPlaygroundConfig,
				ts: { presets: ["stylistic", "logical"], rules: {} },
			}),
		).toBe(true);
	});

	it("returns false when a preset is added", () => {
		expect(
			isDefaultPlaygroundConfig(
				setPlaygroundPreset(
					defaultPlaygroundConfig,
					"ts",
					"logicalStrict",
					true,
				),
			),
		).toBe(false);
	});

	it("returns false when a rule has its own setting", () => {
		expect(
			isDefaultPlaygroundConfig(
				setPlaygroundRule(defaultPlaygroundConfig, "ts", logicalRule, false),
			),
		).toBe(false);
	});
});

describe(isPlaygroundRuleEnabled, () => {
	it("returns true for a rule in an enabled preset", () => {
		expect(
			isPlaygroundRuleEnabled(defaultPlaygroundConfig.ts, logicalRule),
		).toBe(true);
	});

	it("returns false for a rule that's only in disabled presets", () => {
		expect(
			isPlaygroundRuleEnabled(defaultPlaygroundConfig.ts, strictRule),
		).toBe(false);
	});

	it("prefers a rule's own setting over its presets", () => {
		expect(
			isPlaygroundRuleEnabled(
				{ presets: ["logical"], rules: { debuggerStatements: false } },
				logicalRule,
			),
		).toBe(false);
		expect(
			isPlaygroundRuleEnabled(
				{ presets: [], rules: { emptyFunctions: true } },
				strictRule,
			),
		).toBe(true);
	});
});

describe(parsePlaygroundConfig, () => {
	it("returns the config for valid data", () => {
		const config = {
			...defaultPlaygroundConfig,
			ts: { presets: ["logicalStrict"], rules: { debuggerStatements: false } },
		};

		expect(parsePlaygroundConfig(config)).toEqual(config);
	});

	it("uses the default config for plugins that are left out", () => {
		expect(parsePlaygroundConfig({ json: { presets: [], rules: {} } })).toEqual(
			{
				...defaultPlaygroundConfig,
				json: { presets: [], rules: {} },
			},
		);
	});

	it("removes repeated presets", () => {
		expect(
			parsePlaygroundConfig({
				json: { presets: ["logical", "logical"], rules: {} },
			})?.json.presets,
		).toEqual(["logical"]);
	});

	it.each([
		["a non-object", "logical"],
		["an array", []],
		["a plugin that isn't an object", { ts: true }],
		["presets that aren't an array", { ts: { presets: "logical", rules: {} } }],
		["a preset that isn't a string", { ts: { presets: [1], rules: {} } }],
		["missing rules", { ts: { presets: [] } }],
		[
			"a rule setting that isn't a boolean",
			{ ts: { presets: [], rules: { debuggerStatements: {} } } },
		],
	])("returns undefined for %s", (_, value) => {
		expect(parsePlaygroundConfig(value)).toBeUndefined();
	});
});

describe(setPlaygroundPreset, () => {
	it("adds a preset without changing other plugins", () => {
		expect(
			setPlaygroundPreset(defaultPlaygroundConfig, "ts", "logicalStrict", true),
		).toEqual({
			...defaultPlaygroundConfig,
			ts: { presets: ["logical", "stylistic", "logicalStrict"], rules: {} },
		});
	});

	it("doesn't repeat a preset that's already enabled", () => {
		expect(
			setPlaygroundPreset(defaultPlaygroundConfig, "ts", "logical", true).ts
				.presets,
		).toEqual(["stylistic", "logical"]);
	});

	it("removes a preset", () => {
		expect(
			setPlaygroundPreset(defaultPlaygroundConfig, "ts", "logical", false).ts
				.presets,
		).toEqual(["stylistic"]);
	});
});

describe(setPlaygroundRule, () => {
	it("gives a rule its own setting when turning off a preset's rule", () => {
		expect(
			setPlaygroundRule(defaultPlaygroundConfig, "ts", logicalRule, false).ts
				.rules,
		).toEqual({ debuggerStatements: false });
	});

	it("gives a rule its own setting when turning on a rule outside the presets", () => {
		expect(
			setPlaygroundRule(defaultPlaygroundConfig, "ts", strictRule, true).ts
				.rules,
		).toEqual({ emptyFunctions: true });
	});

	it("removes a rule's own setting when it matches the presets again", () => {
		const config = setPlaygroundRule(
			defaultPlaygroundConfig,
			"ts",
			logicalRule,
			false,
		);

		expect(setPlaygroundRule(config, "ts", logicalRule, true)).toEqual(
			defaultPlaygroundConfig,
		);
	});
});
