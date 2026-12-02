import { parse } from "@humanwhocodes/momoa";
import { describe, expect, it, vi } from "vitest";

import { createVFSLinterHost } from "@flint.fyi/core";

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

		expect(jsonLanguage.getLanguageReports(file, host)).toEqual([]);
	});

	it("reports a parse error as a syntax report without visiting nodes", () => {
		const { file, host } = createFile(`{"a":,}`);
		const visitor = vi.fn();

		jsonLanguage.runFileVisitors(file, [
			{
				services: file.services,
				visitors: new Proxy({}, { get: () => visitor }),
			},
		]);

		expect(jsonLanguage.getLanguageReports(file, host)).toEqual([
			{
				kind: "syntax",
				range: { begin: 5, end: 5 },
				source: "json",
				text: "file.json:1:6 - Unexpected token Comma found. (1:6)",
			},
		]);
		expect(visitor).not.toHaveBeenCalled();
	});

	it("rethrows errors that are not parse errors", () => {
		vi.mocked(parse).mockImplementationOnce(() => {
			throw new TypeError("Unexpected crash.");
		});

		expect(() => createFile(`{"a":1}`)).toThrow("Unexpected crash.");
	});
});
