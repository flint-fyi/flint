import { parseOptions, type ConfigRuleDefinition } from "@flint.fyi/core";

import type { PlaygroundPluginSource } from "./playgroundPlugins.ts";
import type { PlaygroundPluginConfig } from "./types.ts";

/**
 * Creates a config's rules for one plugin.
 * Presets and rules the plugin doesn't have are skipped, since links can outlive them.
 * @throws If a rule's options aren't ones it accepts, naming the rule and what's wrong.
 */
export function getPlaygroundRules(
	plugin: PlaygroundPluginSource,
	pluginConfig: PlaygroundPluginConfig,
): ConfigRuleDefinition[] {
	return [
		...pluginConfig.presets.flatMap((preset) => plugin.presets[preset] ?? []),
		...Object.entries(pluginConfig.rules).flatMap(([id, options]) => {
			const rule = plugin.rulesById.get(id);
			if (!rule) {
				return [];
			}

			if (typeof options === "object") {
				if (!rule.options) {
					return [{ options: true, rule }];
				}

				try {
					parseOptions(rule.options, options);
				} catch (error) {
					throw new Error(
						`The options for ${id} in ${plugin.name} aren't valid. ${getIssuesMessage(error)}`,
						{ cause: error },
					);
				}
			}

			return [{ options, rule }];
		}),
	];
}

function getIssuesMessage(error: unknown): string {
	const issues =
		typeof error === "object" && error !== null && "issues" in error
			? error.issues
			: undefined;

	return Array.isArray(issues)
		? issues
				.map((issue: { message: string; path?: PropertyKey[] }) =>
					[issue.path?.join("."), issue.message].filter(Boolean).join(": "),
				)
				.join(" ")
		: String(error);
}
