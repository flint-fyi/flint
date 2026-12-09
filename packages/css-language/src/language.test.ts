import { describe, expect, it } from "vitest";

import { createVFSLinterHost } from "@flint.fyi/core";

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

	it("reports a parse error and visits the recovered tree", () => {
		const { file, host } = createFile(
			`a { color: red; } }} b { color: blue; }`,
		);
		const properties: string[] = [];

		file.runFileVisitors([
			{
				services: file.services,
				visitors: {
					Declaration: (node: { property: string }) =>
						properties.push(node.property),
				},
			},
		]);

		expect(file.getLanguageReports?.(host)).toEqual([
			{
				kind: "syntax",
				range: { begin: 18, end: 22 },
				source: "css",
				text: "file.css:1:19 - Selector is expected",
			},
		]);
		expect(properties).toEqual(["color", "color"]);
	});
});
