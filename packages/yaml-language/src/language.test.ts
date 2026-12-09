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

		expect(file.getLanguageReports?.(host)).toEqual([]);
	});

	it("visits duplicate keys without language reports", () => {
		const { file, host } = createFile(`a: 1\na: 2\n`);
		const values: string[] = [];

		file.runFileVisitors([
			{
				services: file.services,
				visitors: {
					plain: (node: { value: string }) => values.push(node.value),
				},
			},
		]);

		expect(file.getLanguageReports?.(host)).toEqual([]);
		expect(values).toEqual(["a", "1", "a", "2"]);
	});

	it("reports a parse error as a syntax report without visiting nodes", () => {
		const { file, host } = createFile(`a: b: c`);
		const visitor = vi.fn();

		file.runFileVisitors([
			{
				services: file.services,
				visitors: new Proxy({}, { get: () => visitor }),
			},
		]);

		expect(file.getLanguageReports?.(host)).toEqual([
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
