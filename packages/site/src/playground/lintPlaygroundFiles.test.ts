import { describe, expect, it, vi } from "vitest";

import { lintPlaygroundFiles } from "./lintPlaygroundFiles.ts";
import { defaultPlaygroundConfig } from "./playgroundConfig.ts";
import type { PlaygroundRuleSetting } from "./types.ts";

describe(lintPlaygroundFiles, () => {
	it("returns an AST and no reports for files without issues", async () => {
		const results = await lintPlaygroundFiles([
			{ code: "export const value = [1, 2].map(String);\n", name: "index.ts" },
			{ code: '{ "name": "flint" }', name: "data.json" },
		]);

		expect(results).toEqual({
			"data.json": {
				ast: expect.objectContaining({ kind: "Document" }),
				reports: [],
			},
			"index.ts": {
				ast: expect.objectContaining({ kind: "SourceFile" }),
				reports: [],
			},
		});
	});

	it("returns sorted Flint and TypeScript reports with interpolated messages", async () => {
		const code = [
			"let value: number = 'text';",
			"debugger;",
			"export { value };",
		].join("\n");

		const results = await lintPlaygroundFiles([{ code, name: "index.ts" }]);

		expect(results["index.ts"].reports).toEqual([
			{
				begin: 4,
				column: 4,
				end: 9,
				id: "TS2322",
				line: 0,
				message: "Type 'string' is not assignable to type 'number'.",
				source: "language",
			},
			{
				begin: 28,
				column: 0,
				end: 37,
				id: "ts/debuggerStatements",
				line: 1,
				message: "Debugger statements should not be used in production code.",
				source: "flint",
				suggestions: [
					{ changes: [{ begin: 28, end: 37, text: "" }], id: "removeDebugger" },
				],
				url: "https://flint.fyi/rules/ts/debuggerstatements/",
			},
		]);
	});

	it("uses types imported from other files", async () => {
		const results = await lintPlaygroundFiles([
			{
				code: 'import { unsafe } from "./other";\n\nexport const property = unsafe.property;\n',
				name: "index.ts",
			},
			{ code: "export declare const unsafe: any;\n", name: "other.ts" },
		]);

		expect(results["index.ts"].reports).toContainEqual(
			expect.objectContaining({
				id: "ts/anyMemberAccess",
				message: "Unsafe member access on `any` typed value.",
			}),
		);
	});

	it("lints JSX in .tsx files with the JSX plugin", async () => {
		const results = await lintPlaygroundFiles([
			{
				code: "export const image = <img />;\n",
				name: "image.tsx",
			},
		]);

		expect(results["image.tsx"].reports.map((report) => report.id)).toEqual([
			"jsx/altTexts",
		]);
	});

	it("lints JavaScript files without emit errors in other files", async () => {
		const results = await lintPlaygroundFiles([
			{ code: "export const value = 1;\n", name: "index.ts" },
			{ code: "export const other = 2;\n", name: "other.js" },
		]);

		expect(results).toEqual({
			"index.ts": expect.objectContaining({ reports: [] }),
			"other.js": expect.objectContaining({ reports: [] }),
		});
	});

	it("allows CommonJS imports in .cts files", async () => {
		const results = await lintPlaygroundFiles([
			{
				code: 'import other = require("./other.cjs");\n\nexport = other.value;\n',
				name: "index.cts",
			},
			{ code: "export const value = 1;\n", name: "other.cts" },
		]);

		expect(
			results["index.cts"].reports.filter(
				(report) => report.source === "language",
			),
		).toEqual([]);
	});

	it("doesn't report a rule that the config turns off", async () => {
		const results = await lintPlaygroundFiles(
			[{ code: "debugger;\n", name: "index.ts" }],
			{
				...defaultPlaygroundConfig,
				ts: { presets: ["logical"], rules: { debuggerStatements: false } },
			},
		);

		expect(results["index.ts"].reports).toEqual([]);
	});

	it("reports a rule that the config turns on without its preset", async () => {
		const results = await lintPlaygroundFiles(
			[{ code: "debugger;\n", name: "index.ts" }],
			{
				...defaultPlaygroundConfig,
				ts: { presets: [], rules: { debuggerStatements: true } },
			},
		);

		expect(results["index.ts"].reports.map((report) => report.id)).toEqual([
			"ts/debuggerStatements",
		]);
	});

	it("reports each problem once when a preset and its strict preset are both enabled", async () => {
		const results = await lintPlaygroundFiles(
			[{ code: '{ "a": 1, "a": 2 }', name: "data.json" }],
			{
				...defaultPlaygroundConfig,
				json: { presets: ["logical", "logicalStrict"], rules: {} },
			},
		);

		expect(results["data.json"].reports.map((report) => report.id)).toEqual([
			"json/keyDuplicates",
		]);
	});

	it("reports nothing for a plugin with no presets or rules, since languages only check files that rules run on", async () => {
		const results = await lintPlaygroundFiles(
			[{ code: "debugger;\nlet value: number = 'text';\n", name: "index.ts" }],
			{ ...defaultPlaygroundConfig, ts: { presets: [], rules: {} } },
		);

		expect(results["index.ts"]).toEqual({
			ast: expect.objectContaining({ kind: "SourceFile" }),
			reports: [],
		});
	});

	it("calls onReady once before returning results", async () => {
		const onReady = vi.fn();

		await lintPlaygroundFiles(
			[{ code: "export const value = 1;\n", name: "index.ts" }],
			defaultPlaygroundConfig,
			onReady,
		);

		expect(onReady).toHaveBeenCalledOnce();
	});

	it("returns Flint reports for JSON files", async () => {
		const results = await lintPlaygroundFiles([
			{ code: '{ "a": 1, "a": 2 }', name: "data.json" },
		]);

		expect(results["data.json"].reports.map((report) => report.id)).toEqual([
			"json/keyDuplicates",
		]);
	});

	it("returns a syntax report without an AST for invalid JSON and still lints other files", async () => {
		const results = await lintPlaygroundFiles([
			{ code: '{\n  "a": tru\n}', name: "data.json" },
			{ code: "debugger;\n", name: "index.ts" },
		]);

		expect(results).toEqual({
			"data.json": {
				reports: [
					{
						begin: 9,
						column: 7,
						end: 9,
						id: "SyntaxError",
						line: 1,
						message: "Unexpected identifier 'tru' found.",
						source: "language",
					},
				],
			},
			"index.ts": {
				ast: expect.objectContaining({ kind: "SourceFile" }),
				reports: [expect.objectContaining({ id: "ts/debuggerStatements" })],
			},
		});
	});

	it("reports an unexpected end of JSON input at the end of the file", async () => {
		const results = await lintPlaygroundFiles([
			{ code: '{ "a": ', name: "data.json" },
		]);

		expect(
			results["data.json"].reports.map(({ begin, column, line }) => ({
				begin,
				column,
				line,
			})),
		).toEqual([{ begin: 7, column: 7, line: 0 }]);
	});

	it("ignores files with unsupported extensions", async () => {
		const results = await lintPlaygroundFiles([
			{ code: "debugger;", name: "notes.txt" },
		]);

		expect(results).toEqual({});
	});

	it("includes fixes and the code with them applied", async () => {
		const results = await lintPlaygroundFiles([
			{
				code: "export const value = [1, 2].filter(Boolean)[0];\n",
				name: "index.ts",
			},
		]);

		expect(results["index.ts"].fixedCode).toBe(
			"export const value = [1, 2].find(Boolean);\n",
		);
		expect(
			results["index.ts"].reports.find(
				(report) => report.id === "ts/arrayFinds",
			)?.fix,
		).toEqual([{ begin: 21, end: 46, text: "[1, 2].find(Boolean)" }]);
	});

	it("lints CSS, YAML, and package.json files with their plugins", async () => {
		const results = await lintPlaygroundFiles(
			[
				{ code: "a { color: #ff; }\n", name: "styles.css" },
				{ code: "values: {a: 1}\n", name: "data.yaml" },
				{ code: '{ "name": "Example" }\n', name: "package.json" },
			],
			{
				...defaultPlaygroundConfig,
				yaml: { presets: ["logical", "stylistic"], rules: {} },
			},
		);

		expect(
			Object.fromEntries(
				Object.entries(results).map(([fileName, result]) => [
					fileName,
					[result.ast?.kind, ...result.reports.map((report) => report.id)],
				]),
			),
		).toEqual({
			"data.yaml": ["root", "yaml/blockMappings"],
			"package.json": [
				"Document",
				"package-json/attribution",
				"package-json/descriptionPresence",
				"package-json/licensePresence",
				"package-json/typePresence",
				"package-json/versionPresence",
				"package-json/nameValidity",
			],
			"styles.css": ["StyleSheet", "css/hexColorValidity"],
		});
	});

	it("reports a YAML syntax error instead of linting the file", async () => {
		const results = await lintPlaygroundFiles([
			{ code: "a: [1\nb: }", name: "data.yaml" },
		]);

		expect(results["data.yaml"]).toEqual({
			reports: [
				{
					begin: 6,
					column: 0,
					end: 7,
					id: "SyntaxError",
					line: 1,
					message:
						"Flow sequence in block collection must be sufficiently indented and end with a ]",
					source: "language",
				},
			],
		});
	});

	it("runs the Browser and Node.js plugins on TypeScript files", async () => {
		const results = await lintPlaygroundFiles(
			[{ code: 'import fs from "fs";\n\nalert(fs);\n', name: "index.ts" }],
			{
				...defaultPlaygroundConfig,
				browser: { presets: ["logical"], rules: {} },
				node: { presets: ["logical", "stylistic"], rules: {} },
				ts: { presets: [], rules: {} },
			},
		);

		expect(
			results["index.ts"].reports
				.filter((report) => report.source === "flint")
				.map((report) => report.id),
		).toEqual(["node/nodeProtocols", "browser/alerts"]);
	});

	it("lints with a rule's options", async () => {
		const code = "export const values: string[] = [];\n";
		const lint = async (
			arrayTypes: PlaygroundRuleSetting,
		): Promise<string[]> => {
			const results = await lintPlaygroundFiles([{ code, name: "index.ts" }], {
				...defaultPlaygroundConfig,
				ts: { presets: [], rules: { arrayTypes } },
			});

			return results["index.ts"].reports.map((report) => report.id);
		};

		expect(await lint(true)).toEqual([]);
		expect(await lint({ style: "generic" })).toEqual(["ts/arrayTypes"]);
		await expect(lint({ style: "other" })).rejects.toThrow(
			"The options for arrayTypes in TypeScript aren't valid.",
		);
	});
});
