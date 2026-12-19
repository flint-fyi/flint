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

		expect(file.getLanguageReports?.(host) ?? []).toEqual([]);
	});

	it("reports a parse error as an unparsed file", () => {
		const { file, host } = createFile(`a: b: c`);

		expect(file.runFileVisitors).toBeUndefined();
		expect(file.getLanguageReports?.(host)).toEqual([
			{
				code: "BLOCK_AS_IMPLICIT_KEY",
				kind: "syntax",
				range: { begin: 3, end: 4 },
				source: "yaml",
				text: "file.yaml:1:4 - Nested mappings are not allowed in compact mappings",
			},
		]);
	});

	it("rethrows errors that are not parse errors", () => {
		vi.mocked(parse).mockImplementationOnce(() => {
			throw new TypeError("Unexpected crash.");
		});

		expect(() => createFile(`a: 1`)).toThrow("Unexpected crash.");
	});
});
