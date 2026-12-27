import type {
	PlaygroundConfig,
	PlaygroundPluginConfig,
	PlaygroundPluginId,
	PlaygroundRule,
	PlaygroundRuleOption,
	PlaygroundRuleOptions,
} from "./types.ts";

export const playgroundPluginIds: readonly PlaygroundPluginId[] = [
	"ts",
	"jsx",
	"browser",
	"node",
	"json",
	"package-json",
	"css",
	"yaml",
];

export const defaultPlaygroundConfig: PlaygroundConfig = {
	browser: { presets: [], rules: {} },
	css: { presets: ["logical"], rules: {} },
	json: { presets: ["logical"], rules: {} },
	jsx: { presets: ["logical", "stylistic"], rules: {} },
	node: { presets: [], rules: {} },
	"package-json": { presets: ["logical"], rules: {} },
	ts: { presets: ["logical", "stylistic"], rules: {} },
	yaml: { presets: ["logical"], rules: {} },
};

/**
 * Removes a rule's own setting, so its plugin's presets decide whether it runs.
 */
export function clearPlaygroundRule(
	config: PlaygroundConfig,
	pluginId: PlaygroundPluginId,
	ruleId: string,
): PlaygroundConfig {
	const pluginConfig = config[pluginId];

	return {
		...config,
		[pluginId]: {
			...pluginConfig,
			rules: Object.fromEntries(
				Object.entries(pluginConfig.rules).filter(([id]) => id !== ruleId),
			),
		},
	};
}

/**
 * Reads the options a rule has been given, which is none unless it's on with some.
 */
export function getPlaygroundRuleOptions(
	pluginConfig: PlaygroundPluginConfig,
	ruleId: string,
): PlaygroundRuleOptions {
	const setting = pluginConfig.rules[ruleId];

	return typeof setting === "object" ? setting : {};
}

export function isDefaultPlaygroundConfig(config: PlaygroundConfig): boolean {
	return playgroundPluginIds.every((pluginId) => {
		const defaultPresets = defaultPlaygroundConfig[pluginId].presets;
		const { presets, rules } = config[pluginId];

		return (
			!Object.keys(rules).length &&
			presets.length === defaultPresets.length &&
			defaultPresets.every((preset) => presets.includes(preset))
		);
	});
}

/**
 * Whether a rule runs: its own setting if it has one, or else whether an enabled preset includes it.
 */
export function isPlaygroundRuleEnabled(
	pluginConfig: PlaygroundPluginConfig,
	rule: PlaygroundRule,
): boolean {
	return Object.hasOwn(pluginConfig.rules, rule.id)
		? pluginConfig.rules[rule.id] !== false
		: isInEnabledPreset(pluginConfig, rule);
}

/**
 * Reads a config from untrusted data, such as a shared link.
 * @returns The config, or `undefined` if the data isn't shaped like one.
 */
export function parsePlaygroundConfig(
	value: unknown,
): PlaygroundConfig | undefined {
	if (!isRecord(value)) {
		return undefined;
	}

	const config = { ...defaultPlaygroundConfig };

	for (const pluginId of playgroundPluginIds) {
		const pluginConfig = value[pluginId];
		if (pluginConfig === undefined) {
			continue;
		}

		if (
			!isRecord(pluginConfig) ||
			!isStringArray(pluginConfig.presets) ||
			!isRuleSettings(pluginConfig.rules)
		) {
			return undefined;
		}

		config[pluginId] = {
			presets: [...new Set(pluginConfig.presets)],
			rules: { ...pluginConfig.rules },
		};
	}

	return config;
}

export function setPlaygroundPreset(
	config: PlaygroundConfig,
	pluginId: PlaygroundPluginId,
	preset: string,
	isEnabled: boolean,
): PlaygroundConfig {
	const pluginConfig = config[pluginId];
	const otherPresets = pluginConfig.presets.filter((other) => other !== preset);

	return {
		...config,
		[pluginId]: {
			...pluginConfig,
			presets: isEnabled ? [...otherPresets, preset] : otherPresets,
		},
	};
}

/**
 * Turns a rule on or off, with any options to turn it on with.
 * The rule only gets its own setting when that differs from what its plugin's presets do.
 */
export function setPlaygroundRule(
	config: PlaygroundConfig,
	pluginId: PlaygroundPluginId,
	rule: PlaygroundRule,
	isEnabled: boolean,
	options: PlaygroundRuleOptions = {},
): PlaygroundConfig {
	const cleared = clearPlaygroundRule(config, pluginId, rule.id);
	const hasOptions = isEnabled && !!Object.keys(options).length;

	if (!hasOptions && isEnabled === isInEnabledPreset(cleared[pluginId], rule)) {
		return cleared;
	}

	return {
		...cleared,
		[pluginId]: {
			...cleared[pluginId],
			rules: {
				...cleared[pluginId].rules,
				[rule.id]: hasOptions ? options : isEnabled,
			},
		},
	};
}

function isInEnabledPreset(
	pluginConfig: PlaygroundPluginConfig,
	rule: PlaygroundRule,
): boolean {
	return rule.presets.some((preset) => pluginConfig.presets.includes(preset));
}

/**
 * Gives one of a rule's options a value, or removes it when that's its default.
 * A rule that's left with no options goes back to being on or following its presets.
 */
export function setPlaygroundRuleOption(
	config: PlaygroundConfig,
	pluginId: PlaygroundPluginId,
	rule: PlaygroundRule,
	option: PlaygroundRuleOption,
	value: unknown,
): PlaygroundConfig {
	const otherOptions = Object.fromEntries(
		Object.entries(getPlaygroundRuleOptions(config[pluginId], rule.id)).filter(
			([name]) => name !== option.name,
		),
	);
	const options =
		value === undefined ||
		JSON.stringify(value) === JSON.stringify(option.default)
			? otherOptions
			: { ...otherOptions, [option.name]: value };

	if (!Object.keys(options).length) {
		return setPlaygroundRule(config, pluginId, rule, true);
	}

	return {
		...config,
		[pluginId]: {
			...config[pluginId],
			rules: { ...config[pluginId].rules, [rule.id]: options },
		},
	};
}

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && !!value && !Array.isArray(value);
}

function isRuleSettings(
	value: unknown,
): value is PlaygroundPluginConfig["rules"] {
	return (
		isRecord(value) &&
		Object.values(value).every(
			(setting) => typeof setting === "boolean" || isRecord(setting),
		)
	);
}

function isStringArray(value: unknown): value is string[] {
	return (
		Array.isArray(value) && value.every((entry) => typeof entry === "string")
	);
}
