import { describe, expect, it, vi } from "vitest";

import { createVFSLinterHost, RuleCreator } from "@flint.fyi/core";

import { cssLanguage } from "./language.ts";

function createFile(sourceText: string) {
	const host = createVFSLinterHost({ caseSensitive: true, cwd: "/" });
	const file = cssLanguage.createFileFactory(host).createFile({
		filePath: "file.css",
		filePathAbsolute: "/file.css",
		sourceText,
	});
	return { file, host };
}

describe("cssLanguage", () => {
	it("reports no language reports for valid source text", () => {
		const { file, host } = createFile(`a { color: red; }`);

		expect(file.getLanguageReports?.(host)).toEqual([]);
	});

	it("reports no language reports for valid nested conditions", () => {
		const { file, host } = createFile(
			`@supports (not (display: grid)) { a { color: red; } }`,
		);

		expect(file.getLanguageReports?.(host)).toEqual([]);
	});

	it("reports a parse error inside an unknown condition function", () => {
		const { file, host } = createFile(`@supports unknown(!) {}`);

		expect(file.getLanguageReports?.(host)).toEqual([
			{
				kind: "syntax",
				range: { begin: 18, end: 19 },
				source: "css",
				text: "Unexpected input",
			},
		]);
	});

	it("reports a parse error and visits the recovered tree", async () => {
		const { file, host } = createFile(
			`a { color: red; } }} b { color: blue; }`,
		);
		const properties: string[] = [];

		const rule = new RuleCreator({
			docs: () => "https://example.com",
			pluginId: "test",
			presets: [],
		}).createRule(cssLanguage, {
			about: { description: "", id: "test" },
			messages: {},
			setup: () => ({
				visitors: {
					Declaration: (node) => {
						properties.push(node.property);
					},
				},
			}),
		});
		const runtime = await rule.setup({ host, report: vi.fn() });

		runtime?.addFileVisitors?.(file, {});
		file.runFileVisitors();

		expect(file.getLanguageReports?.(host)).toEqual([
			{
				kind: "syntax",
				range: { begin: 18, end: 22 },
				source: "css",
				text: "Selector is expected",
			},
		]);
		expect(properties).toEqual(["color", "color"]);
	});
});
