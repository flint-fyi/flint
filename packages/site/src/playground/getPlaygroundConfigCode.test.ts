import { describe, expect, it } from "vitest";

import { getPlaygroundConfigCode } from "./getPlaygroundConfigCode.ts";
import { defaultPlaygroundConfig } from "./playgroundConfig.ts";
import type { PlaygroundPlugin, PlaygroundRule } from "./types.ts";

function createRule(id: string): PlaygroundRule {
	return { description: "", id, presets: [] };
}

const plugins: PlaygroundPlugin[] = [
	{
		id: "ts",
		name: "TypeScript",
		presets: ["logical", "logicalStrict", "stylistic"],
		rules: [createRule("consoleCalls"), createRule("debuggerStatements")],
	},
	{
		id: "jsx",
		name: "JSX",
		presets: ["logical", "stylistic"],
		rules: [createRule("altTexts")],
	},
	{
		id: "json",
		name: "JSON",
		presets: ["logical"],
		rules: [createRule("keyDuplicates")],
	},
];

describe(getPlaygroundConfigCode, () => {
	it("writes the default config's presets", () => {
		expect(getPlaygroundConfigCode(defaultPlaygroundConfig, plugins))
			.toMatchInlineSnapshot(`
				"import { jsx } from "@flint.fyi/jsx";
				import { defineConfig, json, ts } from "flint";

				export default defineConfig({
					use: [
						{
							files: ts.files.all,
							rules: [
								ts.presets.logical,
								ts.presets.stylistic,
							],
						},
						{
							files: jsx.files.all,
							rules: [
								jsx.presets.logical,
								jsx.presets.stylistic,
							],
						},
						{
							files: json.files.all,
							rules: json.presets.logical,
						},
					],
				});
				"
			`);
	});

	it("writes individually set rules after presets, in alphabetical order", () => {
		expect(
			getPlaygroundConfigCode(
				{
					json: { presets: [], rules: {} },
					jsx: { presets: [], rules: {} },
					ts: {
						presets: ["logical"],
						rules: { consoleCalls: true, debuggerStatements: false },
					},
				},
				plugins,
			),
		).toMatchInlineSnapshot(`
			"import { defineConfig, ts } from "flint";

			export default defineConfig({
				use: [
					{
						files: ts.files.all,
						rules: [
							ts.presets.logical,
							ts.rules({
								consoleCalls: true,
								debuggerStatements: false,
							}),
						],
					},
				],
			});
			"
		`);
	});

	it("writes a plugin that only has individually set rules", () => {
		expect(
			getPlaygroundConfigCode(
				{
					json: { presets: [], rules: { keyDuplicates: true } },
					jsx: { presets: [], rules: {} },
					ts: { presets: [], rules: {} },
				},
				plugins,
			),
		).toContain(
			[
				"\t\t\trules: json.rules({",
				"\t\t\t\tkeyDuplicates: true,",
				"\t\t\t}),",
			].join("\n"),
		);
	});

	it("leaves out presets and rules that the plugins don't have", () => {
		const code = getPlaygroundConfigCode(
			{
				json: { presets: ["removedPreset"], rules: { removedRule: true } },
				jsx: { presets: [], rules: {} },
				ts: { presets: ["logical"], rules: {} },
			},
			plugins,
		);

		expect(code).not.toContain("removed");
		expect(code).not.toContain("json");
	});

	it("writes an empty config when nothing is enabled", () => {
		expect(
			getPlaygroundConfigCode(
				{
					json: { presets: [], rules: {} },
					jsx: { presets: [], rules: {} },
					ts: { presets: [], rules: {} },
				},
				plugins,
			),
		).toBe(
			[
				'import { defineConfig } from "flint";',
				"",
				"export default defineConfig({",
				"\tuse: [],",
				"});",
				"",
			].join("\n"),
		);
	});
});
