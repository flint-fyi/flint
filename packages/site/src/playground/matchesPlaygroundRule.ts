import type { PlaygroundPluginId, PlaygroundRule } from "./types.ts";

/**
 * Whether every word of a search is in a rule's name, description, or presets.
 * A rule's name also matches as separate words, so "any calls" finds `anyCalls`.
 */
export function matchesPlaygroundRule(
	pluginId: PlaygroundPluginId,
	rule: PlaygroundRule,
	search: string,
): boolean {
	const text = [
		`${pluginId}/${rule.id}`,
		rule.id.replaceAll(/(?=[A-Z])/g, " "),
		rule.description,
		...rule.presets,
	]
		.join(" ")
		.toLowerCase();

	return search
		.toLowerCase()
		.split(/\s+/)
		.every((word) => text.includes(word));
}
