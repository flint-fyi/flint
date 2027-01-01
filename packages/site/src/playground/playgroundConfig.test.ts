import { describe, expect, it } from "vitest";

import {
	clearPlaygroundRule,
	defaultPlaygroundConfig,
	getPlaygroundRuleOptions,
	isDefaultPlaygroundConfig,
	isPlaygroundRuleEnabled,
	parsePlaygroundConfig,
	setPlaygroundPreset,
	setPlaygroundRule,
	setPlaygroundRuleOption,
} from "./playgroundConfig.ts";
import type { PlaygroundRule, PlaygroundRuleOption } from "./types.ts";

const styleOption: PlaygroundRuleOption = {
	choices: ["array", "generic"],
	default: "array",
	kind: "choice",
	name: "style",
};
const namesOption: PlaygroundRuleOption = {
	default: [],
	kind: "strings",
	name: "names",
};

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

describe("rule options", () => {
	it("treats a rule with options as enabled", () => {
		expect(
			isPlaygroundRuleEnabled(
				{ presets: [], rules: { debuggerStatements: { style: "generic" } } },
				logicalRule,
			),
		).toBe(true);
	});

	it("reads rule options from untrusted data", () => {
		expect(
			parsePlaygroundConfig({
				ts: {
					presets: [],
					rules: { debuggerStatements: { style: "generic" } },
				},
			})?.ts.rules,
		).toEqual({ debuggerStatements: { style: "generic" } });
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
			"a rule setting that isn't a boolean or options",
			{ ts: { presets: [], rules: { debuggerStatements: "off" } } },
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

describe("setPlaygroundRule with options", () => {
	it("turns a rule on with options, even when a preset already enables it", () => {
		expect(
			setPlaygroundRule(defaultPlaygroundConfig, "ts", logicalRule, true, {
				style: "generic",
			}).ts.rules,
		).toEqual({ debuggerStatements: { style: "generic" } });
	});

	it("ignores options when turning a rule off", () => {
		expect(
			setPlaygroundRule(defaultPlaygroundConfig, "ts", logicalRule, false, {
				style: "generic",
			}).ts.rules,
		).toEqual({ debuggerStatements: false });
	});
});

describe(getPlaygroundRuleOptions, () => {
	it.each([
		["a rule without a setting", {}, {}],
		["a rule that's only turned on", { debuggerStatements: true }, {}],
		[
			"a rule with options",
			{ debuggerStatements: { style: "generic" } },
			{ style: "generic" },
		],
	])("returns the options of %s", (_, rules, options) => {
		expect(
			getPlaygroundRuleOptions({ presets: [], rules }, "debuggerStatements"),
		).toEqual(options);
	});
});

describe(setPlaygroundRuleOption, () => {
	it("gives a rule in an enabled preset its options", () => {
		const config = setPlaygroundRuleOption(
			defaultPlaygroundConfig,
			"ts",
			logicalRule,
			styleOption,
			"generic",
		);

		expect(config.ts.rules).toEqual({
			debuggerStatements: { style: "generic" },
		});
		expect(isPlaygroundRuleEnabled(config.ts, logicalRule)).toBe(true);
	});

	it("keeps a rule's other options", () => {
		expect(
			setPlaygroundRuleOption(
				{
					...defaultPlaygroundConfig,
					ts: {
						presets: [],
						rules: { debuggerStatements: { style: "generic" } },
					},
				},
				"ts",
				logicalRule,
				namesOption,
				["a"],
			).ts.rules,
		).toEqual({ debuggerStatements: { names: ["a"], style: "generic" } });
	});

	it("goes back to following presets when the last option is its default", () => {
		expect(
			setPlaygroundRuleOption(
				{
					...defaultPlaygroundConfig,
					ts: {
						presets: ["logical"],
						rules: { debuggerStatements: { names: ["a"] } },
					},
				},
				"ts",
				logicalRule,
				namesOption,
				[],
			).ts.rules,
		).toEqual({});
	});

	it("stays turned on when the last option is removed from a rule outside its presets", () => {
		expect(
			setPlaygroundRuleOption(
				{
					...defaultPlaygroundConfig,
					ts: {
						presets: [],
						rules: { debuggerStatements: { style: "generic" } },
					},
				},
				"ts",
				logicalRule,
				styleOption,
				undefined,
			).ts.rules,
		).toEqual({ debuggerStatements: true });
	});
});
