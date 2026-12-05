import { describe, expect, it, vi } from "vitest";
import { parse } from "yaml-unist-parser";

import { createVFSLinterHost } from "@flint.fyi/core";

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

describe("yamlLanguage", () => {
	it("reports no language reports for valid source text", () => {
		const { file, host } = createFile(`a: 1`);

		expect(yamlLanguage.getLanguageReports(file, host)).toEqual([]);
	});

	it("reports a parse error as a syntax report without visiting nodes", () => {
		const { file, host } = createFile(`a: b: c`);
		const visitor = vi.fn();

		yamlLanguage.runFileVisitors(file, [
			{
				services: file.services,
				visitors: new Proxy({}, { get: () => visitor }),
			},
		]);

		expect(yamlLanguage.getLanguageReports(file, host)).toEqual([
			{
				kind: "syntax",
				range: { begin: 3, end: 4 },
				source: "yaml",
				text: "file.yaml:1:4 - Nested mappings are not allowed in compact mappings",
			},
		]);
		expect(visitor).not.toHaveBeenCalled();
	});

	it("rethrows errors that are not parse errors", () => {
		vi.mocked(parse).mockImplementationOnce(() => {
			throw new TypeError("Unexpected crash.");
		});

		expect(() => createFile(`a: 1`)).toThrow("Unexpected crash.");
	});
});
