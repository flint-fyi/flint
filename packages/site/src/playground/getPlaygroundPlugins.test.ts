import { describe, expect, it } from "vitest";

import { getPlaygroundPlugins } from "./getPlaygroundPlugins.ts";
import { defaultPlaygroundConfig } from "./playgroundConfig.ts";
import { playgroundPluginLoaders } from "./playgroundPlugins.ts";

const plugins = getPlaygroundPlugins();

describe(getPlaygroundPlugins, () => {
	it("lists the playground's plugins with their names", () => {
		expect(plugins.map(({ id, name }) => [id, name])).toEqual([
			["ts", "TypeScript"],
			["jsx", "JSX"],
			["browser", "Browser"],
			["node", "Node.js"],
			["json", "JSON"],
			["package-json", "PackageJSON"],
			["css", "CSS"],
			["yaml", "YAML"],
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

	it("describes a rule's options with the controls that edit them", () => {
		const tsRules = plugins.find((plugin) => plugin.id === "ts")?.rules;

		expect(
			tsRules?.find((rule) => rule.id === "classMethodsThis")?.options,
		).toEqual([
			{
				choices: [true, false, "public-fields"],
				default: false,
				description: expect.any(String),
				kind: "choice",
				name: "ignoreClassesThatImplementAnInterface",
			},
			{
				default: false,
				description: expect.any(String),
				kind: "boolean",
				name: "ignoreOverrideMethods",
			},
		]);
		expect(
			tsRules?.find((rule) => rule.id === "tsComments")?.options,
		).toMatchObject([
			{ kind: "json", name: "allowTsExpectError" },
			{ kind: "json", name: "allowTsIgnore" },
			{ kind: "json", name: "allowTsNocheck" },
			{ default: 10, kind: "number", name: "minimumDescriptionLength" },
		]);
		expect(
			plugins
				.find((plugin) => plugin.id === "json")
				?.rules.find((rule) => rule.id === "keyDuplicates")?.options,
		).toEqual([
			{
				default: [],
				description: expect.any(String),
				kind: "strings",
				name: "allowKeys",
			},
		]);
	});

	it.each(plugins)(
		"lists the rules and presets that $id has",
		async (plugin) => {
			const source = await playgroundPluginLoaders[plugin.id]();

			expect(plugin.rules.map((rule) => rule.id)).toEqual(
				[...source.rulesById.keys()].toSorted((a, b) => a.localeCompare(b)),
			);
			expect(plugin.presets).toEqual(Object.keys(source.presets).toSorted());
		},
	);

	it.each(plugins)("has each default preset for $id", (plugin) => {
		expect(plugin.presets).toEqual(
			expect.arrayContaining(defaultPlaygroundConfig[plugin.id].presets),
		);
	});
});
