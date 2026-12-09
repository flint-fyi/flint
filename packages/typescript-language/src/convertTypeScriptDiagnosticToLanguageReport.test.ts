import { stripVTControlCharacters } from "node:util";

import { describe, expect, it } from "vitest";

import { convertTypeScriptDiagnosticToLanguageReport } from "./convertTypeScriptDiagnosticToLanguageReport.ts";

describe("convertTypeScriptDiagnosticToLanguageReport", () => {
	it("sets source to typescript", () => {
		const report = convertTypeScriptDiagnosticToLanguageReport(
			{
				code: 1234,
				file: undefined,
				length: undefined,
				messageText: "TypeScript diagnostic",
				start: undefined,
			},
			"/root",
			"semantic",
		);

		expect(report).toMatchObject({
			code: "TS1234",
			source: "typescript",
		});
	});

	it("leaves the diagnostic's own location out of the text", () => {
		const report = convertTypeScriptDiagnosticToLanguageReport(
			{
				code: 1234,
				file: { fileName: "/root/src/a.ts", text: "let a;\n" },
				length: 1,
				messageText: "TypeScript diagnostic",
				relatedInformation: [
					{
						code: 5678,
						file: { fileName: "/root/src/b.ts", text: "\nlet b;\n" },
						length: 1,
						messageText: "Related diagnostic",
						start: 5,
					},
				],
				start: 4,
			},
			"/root",
			"semantic",
		);

		expect(report.range).toEqual({ begin: 4, end: 5 });
		expect(stripVTControlCharacters(report.text)).toMatchInlineSnapshot(`
			"TS1234: TypeScript diagnostic

			1 let a;
			      ~

			 src/b.ts:2:5
			  2 let b;
			        ~
			  Related diagnostic"
		`);
	});
});
