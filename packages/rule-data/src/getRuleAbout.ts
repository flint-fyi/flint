import type { RuleAbout } from "@flint.fyi/core";

import {
	getPluginNames,
	getRuleAbouts,
} from "./getRuleAbouts.ts" with { type: "macro" };
import { getFlintRuleId } from "./ruleData.ts";

const pluginNames = new Map(Object.entries(getPluginNames()));
const ruleAbouts: Partial<Record<string, RuleAbout>> = getRuleAbouts();

export function getPluginName(pluginId: string): string {
	const pluginName = pluginNames.get(pluginId);
	if (!pluginName) {
		throw new Error(`Unknown Flint plugin: ${pluginId}.`);
	}

	return pluginName;
}

export function getRuleAbout(pluginId: string, ruleId: string): RuleAbout {
	const about = getRuleAboutSafe(pluginId, ruleId);

	if (!about) {
		throw new Error(`Unknown rule for ${pluginId}: ${ruleId}.`);
	}

	return about;
}

export function getRuleAboutSafe(
	pluginId: string,
	ruleId: string,
): RuleAbout | undefined {
	return ruleAbouts[getFlintRuleId(pluginId, ruleId)];
}
