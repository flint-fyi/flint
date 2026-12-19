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

	it("keeps only messages in the text", () => {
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
		expect(report.text).toBe(
			"TypeScript diagnostic\n  src/b.ts:2:5 - Related diagnostic",
		);
	});
});
