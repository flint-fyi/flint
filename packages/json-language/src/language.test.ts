import { parse } from "@humanwhocodes/momoa";
import { describe, expect, it, vi } from "vitest";

import { createVFSLinterHost, RuleCreator } from "@flint.fyi/core";

import { jsonLanguage } from "./language.ts";

vi.mock("@humanwhocodes/momoa", async (importOriginal) => {
	const original = await importOriginal<{ parse: typeof parse }>();
	return { ...original, parse: vi.fn(original.parse) };
});

function createFile(sourceText: string, filePathAbsolute = "/file.json") {
	const host = createVFSLinterHost({ caseSensitive: true, cwd: "/" });
	const file = jsonLanguage.createFileFactory(host).createFile({
		filePath: filePathAbsolute.slice(1),
		filePathAbsolute,
		sourceText,
	});
	return { file, host };
}

describe("jsonLanguage", () => {
	it("reports no language reports for valid source text", () => {
		const { file, host } = createFile(`{"a":1}`);

		expect(file.getLanguageReports?.(host)).toEqual([]);
	});

	it("reports a parse error as a syntax report without visiting nodes", async () => {
		const { file, host } = createFile(`{"a":,}`);
		const visitor = vi.fn();

		const rule = new RuleCreator({
			docs: () => "https://example.com",
			pluginId: "test",
			presets: [],
		}).createRule(jsonLanguage, {
			about: { description: "", id: "test" },
			messages: {},
			setup: () => ({ visitors: { Document: visitor } }),
		});
		const runtime = await rule.setup({ host, report: vi.fn() });

		runtime?.addFileVisitors?.(file, {});
		file.runFileVisitors();

		expect(file.getLanguageReports?.(host)).toEqual([
			{
				kind: "syntax",
				range: { begin: 5, end: 6 },
				source: "json",
				text: "Unexpected token Comma found.",
			},
		]);
		expect(visitor).not.toHaveBeenCalled();
	});

	it("keeps an end-of-input parse error's range off the next line", () => {
		const { file, host } = createFile(`{"a":1\n`);

		expect(file.getLanguageReports?.(host)).toEqual([
			{
				kind: "syntax",
				range: { begin: 6, end: 6 },
				source: "json",
				text: "Unexpected end of input found.",
			},
		]);
	});

	it.each([
		"/.vscode/settings.json",
		"/jsconfig.json",
		"/packages/example/.vscode/launch.json",
		"/packages/example/tsconfig.json",
		"/tsconfig.build.json",
		"C:\\example\\.vscode\\settings.json",
		"C:\\example\\tsconfig.json",
	])("allows comments and trailing commas in %s", (filePathAbsolute) => {
		const { file, host } = createFile(
			`// line\n{"a": [1, /* block */ ],}`,
			filePathAbsolute,
		);

		expect(file.getLanguageReports?.(host)).toEqual([]);
	});

	it.each([
		"/.vscode/nested/data.json",
		"/my-tsconfig.json",
		"/package.json",
		"/settings.json",
		"/tsconfig/package.json",
	])("reports comments in %s", (filePathAbsolute) => {
		const { file, host } = createFile(`{"a":1} // line`, filePathAbsolute);

		expect(file.getLanguageReports?.(host)).toEqual([
			{
				kind: "syntax",
				range: { begin: 8, end: 9 },
				source: "json",
				text: "Unexpected character '/' found.",
			},
		]);
	});

	it("reports trailing commas in ordinary JSON files", () => {
		const { file, host } = createFile(`{"a":1,}`, "/package.json");

		expect(file.getLanguageReports?.(host)).toMatchObject([{ kind: "syntax" }]);
	});

	it("rethrows errors that are not parse errors", () => {
		vi.mocked(parse).mockImplementationOnce(() => {
			throw new TypeError("Unexpected crash.");
		});

		expect(() => createFile(`{"a":1}`)).toThrow("Unexpected crash.");
	});
});
