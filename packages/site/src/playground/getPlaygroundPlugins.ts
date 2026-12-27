import {
	getPluginName,
	getRuleAboutSafe,
	getRuleOptions,
	ruleData,
} from "@flint.fyi/rule-data";

import { getPlaygroundRuleOptions } from "./getPlaygroundRuleOptions.ts";
import { playgroundPluginIds } from "./playgroundConfig.ts";
import type { PlaygroundPlugin } from "./types.ts";

/**
 * Lists each plugin's presets and rules for the config view.
 * This reads rule data rather than the plugins, which only the playground's worker loads.
 */
export function getPlaygroundPlugins(): PlaygroundPlugin[] {
	return playgroundPluginIds.map((id) => {
		const rules = ruleData
			.flatMap(({ flint }) => {
				const about = flint.plugin === id && getRuleAboutSafe(id, flint.name);
				if (!about) {
					return [];
				}

				const options = getPlaygroundRuleOptions(getRuleOptions(id, about.id));

				return [
					{
						description: about.description,
						id: about.id,
						...(options.length && { options }),
						presets: [...(about.presets ?? [])],
					},
				];
			})
			.toSorted((a, b) => a.id.localeCompare(b.id));

		return {
			id,
			name: getPluginName(id),
			presets: [...new Set(rules.flatMap((rule) => rule.presets))].toSorted(),
			rules,
		};
	});
}
