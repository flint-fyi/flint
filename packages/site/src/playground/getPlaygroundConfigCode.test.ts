import { describe, expect, it } from "vitest";

import { getPlaygroundConfigCode } from "./getPlaygroundConfigCode.ts";
import { defaultPlaygroundConfig } from "./playgroundConfig.ts";
import type {
	PlaygroundConfig,
	PlaygroundPlugin,
	PlaygroundRule,
} from "./types.ts";

const emptyConfig: PlaygroundConfig = {
	browser: { presets: [], rules: {} },
	css: { presets: [], rules: {} },
	json: { presets: [], rules: {} },
	jsx: { presets: [], rules: {} },
	node: { presets: [], rules: {} },
	"package-json": { presets: [], rules: {} },
	ts: { presets: [], rules: {} },
	yaml: { presets: [], rules: {} },
};

function createRule(id: string): PlaygroundRule {
	return { description: "", id, presets: [] };
}

const plugins: PlaygroundPlugin[] = [
	{
		id: "ts",
		name: "TypeScript",
		presets: ["logical", "logicalStrict", "stylistic"],
		rules: [
			{ ...createRule("consoleCalls"), options: [] },
			createRule("debuggerStatements"),
		],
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
					...emptyConfig,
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
					...emptyConfig,
					json: { presets: [], rules: { keyDuplicates: true } },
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
				...emptyConfig,
				json: { presets: ["removedPreset"], rules: { removedRule: true } },
				ts: { presets: ["logical"], rules: {} },
			},
			plugins,
		);

		expect(code).not.toContain("removed");
		expect(code).not.toContain("json");
	});

	it("writes an empty config when nothing is enabled", () => {
		expect(getPlaygroundConfigCode(emptyConfig, plugins)).toBe(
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

	it("writes a rule's options", () => {
		expect(
			getPlaygroundConfigCode(
				{
					...emptyConfig,
					ts: {
						presets: [],
						rules: {
							consoleCalls: {
								allow: ["warn", "error"],
								"dashed-name": { deep: true },
								style: "strict",
							},
						},
					},
				},
				plugins,
			),
		).toContain(
			'\t\t\t\tconsoleCalls: { allow: ["warn", "error"], "dashed-name": { deep: true }, style: "strict" },',
		);
	});

	it("groups plugins that lint the same files, and names each plugin's import", () => {
		expect(
			getPlaygroundConfigCode(
				{
					...emptyConfig,
					browser: { presets: ["logical"], rules: {} },
					node: { presets: [], rules: { nodeProtocols: true } },
					"package-json": { presets: ["logical"], rules: {} },
				},
				[
					...plugins,
					{
						id: "browser",
						name: "Browser",
						presets: ["logical"],
						rules: [],
					},
					{
						id: "node",
						name: "Node.js",
						presets: [],
						rules: [createRule("nodeProtocols")],
					},
					{
						id: "package-json",
						name: "PackageJSON",
						presets: ["logical"],
						rules: [],
					},
				],
			),
		).toMatchInlineSnapshot(`
			"import { browser } from "@flint.fyi/browser";
			import { node } from "@flint.fyi/node";
			import { defineConfig, packageJson, ts } from "flint";

			export default defineConfig({
				use: [
					{
						files: ts.files.all,
						rules: [
							browser.presets.logical,
							node.rules({
								nodeProtocols: true,
							}),
						],
					},
					{
						files: packageJson.files.all,
						rules: packageJson.presets.logical,
					},
				],
			});
			"
		`);
	});

	it("writes a rule without options as on, even if its setting has some", () => {
		expect(
			getPlaygroundConfigCode(
				{
					...emptyConfig,
					ts: {
						presets: [],
						rules: { debuggerStatements: { style: "generic" } },
					},
				},
				plugins,
			),
		).toContain("\t\t\t\tdebuggerStatements: true,");
	});
});
