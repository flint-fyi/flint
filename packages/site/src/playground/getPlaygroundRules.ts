import type { ConfigRuleDefinition } from "@flint.fyi/core";

import type { PlaygroundPluginSource } from "./playgroundPlugins.ts";
import type { PlaygroundPluginConfig } from "./types.ts";

/**
 * Creates a config's rules for one plugin.
 * Presets and rules the plugin doesn't have are skipped, since links can outlive them.
 */
export function getPlaygroundRules(
	plugin: PlaygroundPluginSource,
	pluginConfig: PlaygroundPluginConfig,
): ConfigRuleDefinition[] {
	return [
		...pluginConfig.presets.flatMap((preset) => plugin.presets[preset] ?? []),
		...Object.entries(pluginConfig.rules).flatMap(([id, options]) => {
			const rule = plugin.rulesById.get(id);

			return rule ? [{ options, rule }] : [];
		}),
	];
}
