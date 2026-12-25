import { playgroundPluginIds } from "./playgroundConfig.ts";
import type { PlaygroundConfig, PlaygroundPlugin } from "./types.ts";

const flintPluginIds = new Set(["json", "ts"]);

/**
 * Writes the `flint.config.ts` that lints the way the playground's config does.
 */
export function getPlaygroundConfigCode(
	config: PlaygroundConfig,
	plugins: readonly PlaygroundPlugin[],
): string {
	const uses = playgroundPluginIds.flatMap((pluginId) => {
		const plugin = plugins.find((other) => other.id === pluginId);
		if (!plugin) {
			return [];
		}

		const pluginConfig = config[pluginId];
		const presets = plugin.presets
			.filter((preset) => pluginConfig.presets.includes(preset))
			.map((preset) => `${pluginId}.presets.${preset}`);
		const rules = plugin.rules
			.filter((rule) => rule.id in pluginConfig.rules)
			.map((rule) => `${rule.id}: ${pluginConfig.rules[rule.id]},`);
		const entries = rules.length
			? [...presets, [`${pluginId}.rules({`, ...indent(rules), "})"].join("\n")]
			: presets;

		return entries.length ? [{ entries, pluginId }] : [];
	});
	const pluginIds = uses.map((use) => use.pluginId);
	const flintImports = [
		"defineConfig",
		...pluginIds.filter((pluginId) => flintPluginIds.has(pluginId)).toSorted(),
	];

	return [
		...pluginIds
			.filter((pluginId) => !flintPluginIds.has(pluginId))
			.map(
				(pluginId) => `import { ${pluginId} } from "@flint.fyi/${pluginId}";`,
			),
		`import { ${flintImports.join(", ")} } from "flint";`,
		"",
		"export default defineConfig({",
		...indent(
			uses.length
				? [
						"use: [",
						...indent(
							uses.flatMap(({ entries, pluginId }) => [
								"{",
								...indent([
									`files: ${pluginId}.files.all,`,
									...(entries.length === 1
										? [`rules: ${entries[0]},`]
										: [
												"rules: [",
												...indent(entries.map((entry) => `${entry},`)),
												"],",
											]),
								]),
								"},",
							]),
						),
						"],",
					]
				: ["use: [],"],
		),
		"});",
		"",
	].join("\n");
}

function indent(lines: readonly string[]): string[] {
	return lines.flatMap((line) => line.split("\n").map((part) => `\t${part}`));
}
