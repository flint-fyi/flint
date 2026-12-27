import type { RuleAbout } from "@flint.fyi/core";

import {
	getPluginNames,
	getRuleAbouts,
	getRuleOptionSchemas,
} from "./getRuleAbouts.ts" with { type: "macro" };
import { getFlintRuleId } from "./ruleData.ts";

const pluginNames = new Map(Object.entries(getPluginNames()));
const ruleAbouts: Partial<Record<string, RuleAbout>> = getRuleAbouts();
const ruleOptionSchemas: Partial<Record<string, RuleOptionSchemas>> =
	getRuleOptionSchemas();

/**
 * JSON Schemas for a rule's options, keyed by option name.
 * An option whose schema can't be described as JSON Schema has an empty one.
 */
export type RuleOptionSchemas = Record<string, Record<string, unknown>>;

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

/**
 * Gets JSON Schemas for a rule's options, which is none for a rule without options or an unknown rule.
 */
export function getRuleOptions(
	pluginId: string,
	ruleId: string,
): RuleOptionSchemas {
	return ruleOptionSchemas[getFlintRuleId(pluginId, ruleId)] ?? {};
}
