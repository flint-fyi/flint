import { parse } from "@humanwhocodes/momoa";
import { describe, expect, it, vi } from "vitest";

import { createVFSLinterHost, RuleCreator } from "@flint.fyi/core";
import { createReportSnapshot } from "@flint.fyi/rule-tester";

import { jsonLanguage } from "./language.ts";

vi.mock("@humanwhocodes/momoa", async (importOriginal) => {
	const original = await importOriginal<{ parse: typeof parse }>();
	return { ...original, parse: vi.fn(original.parse) };
});

function createFile(sourceText: string) {
	const host = createVFSLinterHost({ caseSensitive: true, cwd: "/" });
	const file = jsonLanguage.createFileFactory(host).createFile({
		filePath: "file.json",
		filePathAbsolute: "/file.json",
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

		const reports = file.getLanguageReports?.(host) ?? [];

		expect(reports).toMatchObject([{ kind: "syntax", source: "json" }]);
		expect(createReportSnapshot(file.about.sourceText, reports))
			.toMatchInlineSnapshot(`
			{"a":,}
			     ~
			     Unexpected token Comma found.
		`);
		expect(visitor).not.toHaveBeenCalled();
	});

	it("keeps an end-of-input parse error's range off the next line", () => {
		const { file, host } = createFile(`{"a":1\n`);

		expect(
			createReportSnapshot(
				file.about.sourceText,
				file.getLanguageReports?.(host) ?? [],
			),
		).toMatchInlineSnapshot(`
			{"a":1
			      
			      Unexpected end of input found.
		`);
	});

	it("rethrows errors that are not parse errors", () => {
		vi.mocked(parse).mockImplementationOnce(() => {
			throw new TypeError("Unexpected crash.");
		});

		expect(() => createFile(`{"a":1}`)).toThrow("Unexpected crash.");
	});
});
