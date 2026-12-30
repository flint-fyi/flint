import { describe, expect, it, vi } from "vitest";
import { parse } from "yaml-unist-parser";

import { createVFSLinterHost, RuleCreator } from "@flint.fyi/core";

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

	it("reports a parse error as a syntax report without visiting nodes", async () => {
		const { file, host } = createFile(`a: b: c`);
		const visitor = vi.fn();

		const rule = new RuleCreator({
			docs: () => "https://example.com",
			pluginId: "test",
			presets: [],
		}).createRule(yamlLanguage, {
			about: { description: "", id: "test" },
			messages: {},
			setup: () => ({ visitors: { root: visitor } }),
		});
		const runtime = await rule.setup({ host, report: vi.fn() });

		runtime?.addFileVisitors?.(file, {});
		file.runFileVisitors();

		expect(file.getLanguageReports?.(host)).toEqual([
			{
				kind: "syntax",
				range: { begin: 3, end: 4 },
				source: "yaml",
				text: "file.yaml:1:4 - Nested mappings are not allowed in compact mappings",
			},
		]);
		expect(visitor).not.toHaveBeenCalled();
		expect(file.prepareDisableDirectives?.()).toBeUndefined();
	});

	it("rethrows errors that are not parse errors", () => {
		vi.mocked(parse).mockImplementationOnce(() => {
			throw new TypeError("Unexpected crash.");
		});

		expect(() => createFile(`a: 1`)).toThrow("Unexpected crash.");
	});
});
