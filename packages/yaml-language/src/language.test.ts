import { describe, expect, it, vi } from "vitest";
import { parse } from "yaml-unist-parser";

import {
	createVFSLinterHost,
	RuleCreator,
	type LanguageFile,
	type LinterHost,
} from "@flint.fyi/core";

import { yamlLanguage } from "./language.ts";

vi.mock("yaml-unist-parser", async (importOriginal) => {
	const original = await importOriginal<{ parse: typeof parse }>();
	return { ...original, parse: vi.fn(original.parse) };
});

function createFile(sourceText: string) {
	const host = createVFSLinterHost({ caseSensitive: true, cwd: "/" });
	const file = yamlLanguage.createFileFactory(host).createFile({
		filePath: "file.yaml",
		filePathAbsolute: "/file.yaml",
		sourceText,
	});
	return { file, host };
}

/**
 * Visits a file with a rule, returning "root" for the root node and each plain scalar's value.
 */
async function visitFile(
	file: LanguageFile,
	host: LinterHost,
): Promise<string[]> {
	const visited: string[] = [];
	const rule = new RuleCreator({
		docs: () => "https://example.com",
		pluginId: "test",
		presets: [],
	}).createRule(yamlLanguage, {
		about: { description: "", id: "test" },
		messages: {},
		setup: () => ({
			visitors: {
				plain: (node) => visited.push(node.value),
				root: () => visited.push("root"),
			},
		}),
	});
	const runtime = await rule.setup({ host, report: vi.fn() });

	runtime?.addFileVisitors?.(file, {});
	file.runFileVisitors();

	return visited;
}

describe("yamlLanguage", () => {
	it("reports no language reports for valid source text", () => {
		const { file, host } = createFile(`a: 1`);

		expect(file.getLanguageReports?.(host)).toEqual([]);
	});

	it("visits blank source text without language reports", async () => {
		const { file, host } = createFile(`  \n`);

		expect(file.getLanguageReports?.(host)).toEqual([]);
		expect(await visitFile(file, host)).toEqual(["root"]);
	});

	it("visits duplicate keys without language reports", async () => {
		const { file, host } = createFile(`a: 1\na: 2\n`);

		expect(file.getLanguageReports?.(host)).toEqual([]);
		expect(await visitFile(file, host)).toEqual(["root", "a", "1", "a", "2"]);
	});

	it("reports only the first stream error of a derailed document and visits the recovered tree", async () => {
		const { file, host } = createFile(`a: 1\n]\nb: 2\n---\nc: d: e\n`);

		expect(file.getLanguageReports?.(host)).toEqual([
			{
				code: "UNEXPECTED_TOKEN",
				kind: "syntax",
				range: { begin: 5, end: 6 },
				source: "yaml",
				text: `Unexpected flow-seq-end token in YAML stream: "]"`,
			},
			{
				code: "BLOCK_AS_IMPLICIT_KEY",
				kind: "syntax",
				range: { begin: 19, end: 20 },
				source: "yaml",
				text: "Nested mappings are not allowed in compact mappings",
			},
		]);
		expect(await visitFile(file, host)).toEqual([
			"root",
			"a",
			"1",
			"c",
			"d",
			"e",
		]);
	});

	it("reports the first stream error of each derailed document", () => {
		const { file, host } = createFile(`a: 1\n]\nb: 2\n---\nc: 1\n]\nd: 2\n`);

		expect(
			file.getLanguageReports?.(host).map((report) => report.range),
		).toEqual([
			{ begin: 5, end: 6 },
			{ begin: 21, end: 22 },
		]);
	});

	it("reports a stream error after another unexpected token error", () => {
		const { file, host } = createFile(`a: [1,,2]\nb: 2\n]\n`);

		expect(file.getLanguageReports?.(host)).toEqual([
			{
				code: "UNEXPECTED_TOKEN",
				kind: "syntax",
				range: { begin: 6, end: 7 },
				source: "yaml",
				text: "Unexpected , in flow sequence",
			},
			{
				code: "UNEXPECTED_TOKEN",
				kind: "syntax",
				range: { begin: 15, end: 16 },
				source: "yaml",
				text: `Unexpected flow-seq-end token in YAML stream: "]"`,
			},
		]);
	});

	it("reports every unexpected token error outside the stream", () => {
		const { file, host } = createFile(`a: [3,,4]\nb: [5,,6]\n`);

		expect(
			file.getLanguageReports?.(host).map((report) => report.text),
		).toEqual([
			"Unexpected , in flow sequence",
			"Unexpected , in flow sequence",
		]);
	});

	it("reports a parse error without visiting nodes when no tree can be built", async () => {
		const { file, host } = createFile(`a: [1, 2\nb: 3\n`);

		expect(file.getLanguageReports?.(host)).toEqual([
			{
				code: "BAD_INDENT",
				kind: "syntax",
				range: { begin: 9, end: 10 },
				source: "yaml",
				text: "Flow sequence in block collection must be sufficiently indented and end with a ]",
			},
		]);
		expect(await visitFile(file, host)).toEqual([]);
	});

	it("throws when the parser builds no tree for source text without parse errors", () => {
		const emptyRoot = parse("", { throwOnParseErrors: false });
		vi.mocked(parse).mockReturnValueOnce(emptyRoot);

		expect(() => createFile(`a: 1`)).toThrow(
			"yaml-unist-parser built no tree for file.yaml",
		);
	});
});
