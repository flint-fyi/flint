import { describe, expect, it } from "vitest";

import { getPlaygroundPlugins } from "./getPlaygroundPlugins.ts";
import { defaultPlaygroundConfig } from "./playgroundConfig.ts";
import { playgroundPlugins } from "./playgroundPlugins.ts";

describe(getPlaygroundPlugins, () => {
	const plugins = getPlaygroundPlugins();

	it("lists the playground's plugins with their names", () => {
		expect(plugins.map(({ id, name }) => [id, name])).toEqual([
			["ts", "TypeScript"],
			["jsx", "JSX"],
			["json", "JSON"],
		]);
	});

	it("lists a plugin's presets and rules in alphabetical order", () => {
		expect(plugins.find((plugin) => plugin.id === "json")).toEqual({
			id: "json",
			name: "JSON",
			presets: ["logical", "logicalStrict"],
			rules: [
				expect.objectContaining({ id: "keyDuplicates" }),
				expect.objectContaining({ id: "keyNormalization" }),
				expect.objectContaining({ id: "valueSafety" }),
			],
		});
	});

	it("describes each rule with its presets", () => {
		expect(
			plugins
				.find((plugin) => plugin.id === "ts")
				?.rules.find((rule) => rule.id === "debuggerStatements"),
		).toEqual({
			description: expect.any(String),
			id: "debuggerStatements",
			presets: ["logical", "logicalStrict"],
		});
	});

	it.each(plugins)("lists the rules and presets that $id has", (plugin) => {
		const source = playgroundPlugins[plugin.id];

		expect(plugin.rules.map((rule) => rule.id)).toEqual(
			[...source.rulesById.keys()].toSorted((a, b) => a.localeCompare(b)),
		);
		expect(plugin.presets).toEqual(Object.keys(source.presets).toSorted());
	});

	it.each(plugins)("has each default preset for $id", (plugin) => {
		expect(plugin.presets).toEqual(
			expect.arrayContaining(defaultPlaygroundConfig[plugin.id].presets),
		);
	});
});
