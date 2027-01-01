import { playgroundPluginIds } from "./playgroundConfig.ts";
import type {
	PlaygroundConfig,
	PlaygroundPlugin,
	PlaygroundPluginId,
} from "./types.ts";

interface PluginCode {
	/**
	 * The plugin whose files this one lints, if it doesn't have files of its own.
	 */
	filesName?: string;
	name: string;
	source: string;
}

const identifierPattern = /^[a-z_$][\w$]*$/i;

const pluginCodes: Record<PlaygroundPluginId, PluginCode> = {
	browser: { filesName: "ts", name: "browser", source: "@flint.fyi/browser" },
	css: { name: "css", source: "@flint.fyi/css" },
	json: { name: "json", source: "flint" },
	jsx: { name: "jsx", source: "@flint.fyi/jsx" },
	node: { filesName: "ts", name: "node", source: "@flint.fyi/node" },
	"package-json": { name: "packageJson", source: "flint" },
	ts: { name: "ts", source: "flint" },
	yaml: { name: "yaml", source: "flint" },
};

/**
 * Writes the `flint.config.ts` that lints the way the playground's config does.
 */
export function getPlaygroundConfigCode(
	config: PlaygroundConfig,
	plugins: readonly PlaygroundPlugin[],
): string {
	const entriesByFilesName = new Map<string, string[]>();
	const namesBySource = new Map<string, Set<string>>([
		["flint", new Set(["defineConfig"])],
	]);

	for (const pluginId of playgroundPluginIds) {
		const plugin = plugins.find((other) => other.id === pluginId);
		if (!plugin) {
			continue;
		}

		const { filesName, name } = pluginCodes[pluginId];
		const pluginConfig = config[pluginId];
		const rules = plugin.rules
			.filter((rule) => rule.id in pluginConfig.rules)
			.map(
				(rule) =>
					`${rule.id}: ${formatValue(rule.options ? pluginConfig.rules[rule.id] : pluginConfig.rules[rule.id] !== false)},`,
			);
		const entries = [
			...plugin.presets
				.filter((preset) => pluginConfig.presets.includes(preset))
				.map((preset) => `${name}.presets.${preset}`),
			...(rules.length
				? [[`${name}.rules({`, ...indent(rules), "})"].join("\n")]
				: []),
		];
		if (!entries.length) {
			continue;
		}

		for (const used of [pluginCodes[pluginId], pluginCodes.ts]) {
			if (used.name === name || used.name === filesName) {
				namesBySource.set(
					used.source,
					(namesBySource.get(used.source) ?? new Set()).add(used.name),
				);
			}
		}

		entriesByFilesName.set(filesName ?? name, [
			...(entriesByFilesName.get(filesName ?? name) ?? []),
			...entries,
		]);
	}

	return [
		...[...namesBySource]
			.toSorted(
				([a], [b]) =>
					Number(a === "flint") - Number(b === "flint") || a.localeCompare(b),
			)
			.map(
				([source, names]) =>
					`import { ${[...names].toSorted().join(", ")} } from "${source}";`,
			),
		"",
		"export default defineConfig({",
		...indent(
			entriesByFilesName.size
				? [
						"use: [",
						...indent(
							[...entriesByFilesName].flatMap(([filesName, entries]) => [
								"{",
								...indent([
									`files: ${filesName}.files.all,`,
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

function formatValue(value: unknown): string {
	if (Array.isArray(value)) {
		return `[${value.map(formatValue).join(", ")}]`;
	}

	if (typeof value !== "object" || value === null) {
		return JSON.stringify(value);
	}

	const properties = Object.entries(value).map(
		([key, property]) =>
			`${identifierPattern.test(key) ? key : JSON.stringify(key)}: ${formatValue(property)}`,
	);

	return properties.length ? `{ ${properties.join(", ")} }` : "{}";
}

function indent(lines: readonly string[]): string[] {
	return lines.flatMap((line) => line.split("\n").map((part) => `\t${part}`));
}
