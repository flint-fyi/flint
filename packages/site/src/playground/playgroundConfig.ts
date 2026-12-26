import type {
	PlaygroundConfig,
	PlaygroundPluginConfig,
	PlaygroundPluginId,
	PlaygroundRule,
} from "./types.ts";

export const playgroundPluginIds: readonly PlaygroundPluginId[] = [
	"ts",
	"jsx",
	"json",
];

export const defaultPlaygroundConfig: PlaygroundConfig = {
	json: { presets: ["logical"], rules: {} },
	jsx: { presets: ["logical", "stylistic"], rules: {} },
	ts: { presets: ["logical", "stylistic"], rules: {} },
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
	return pluginConfig.rules[rule.id] ?? isInEnabledPreset(pluginConfig, rule);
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
			!isRecord(pluginConfig.rules) ||
			!isBooleanRecord(pluginConfig.rules)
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
 * Turns a rule on or off.
 * The rule only gets its own setting when that differs from what its plugin's presets do.
 */
export function setPlaygroundRule(
	config: PlaygroundConfig,
	pluginId: PlaygroundPluginId,
	rule: PlaygroundRule,
	isEnabled: boolean,
): PlaygroundConfig {
	const cleared = clearPlaygroundRule(config, pluginId, rule.id);

	if (isEnabled === isInEnabledPreset(cleared[pluginId], rule)) {
		return cleared;
	}

	return {
		...cleared,
		[pluginId]: {
			...cleared[pluginId],
			rules: { ...cleared[pluginId].rules, [rule.id]: isEnabled },
		},
	};
}

function isBooleanRecord(
	value: Record<string, unknown>,
): value is Record<string, boolean> {
	return Object.values(value).every((entry) => typeof entry === "boolean");
}

function isInEnabledPreset(
	pluginConfig: PlaygroundPluginConfig,
	rule: PlaygroundRule,
): boolean {
	return rule.presets.some((preset) => pluginConfig.presets.includes(preset));
}

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && !!value && !Array.isArray(value);
}

function isStringArray(value: unknown): value is string[] {
	return (
		Array.isArray(value) && value.every((entry) => typeof entry === "string")
	);
}
