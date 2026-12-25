import { stripVTControlCharacters } from "node:util";

import { toRootedFilePath } from "typescript-native/path";
import type { Diagnostic } from "typescript-native/sync";
import { describe, expect, it } from "vitest";

import { convertTypeScriptDiagnosticToLanguageReport } from "./convertTypeScriptDiagnosticToLanguageReport.ts";

describe("convertTypeScriptDiagnosticToLanguageReport", () => {
	it("indents nested message-chain entries by two spaces per depth", () => {
		expect(
			convertTypeScriptDiagnosticToLanguageReport(
				{
					category: 1,
					code: 1234,
					end: 0,
					messageChain: [
						{
							category: 1,
							code: 1234,
							end: 0,
							messageChain: [
								{
									category: 1,
									code: 1234,
									end: 0,
									pos: 0,
									text: "Grandchild",
								},
							],
							pos: 0,
							text: "Child",
						},
					],
					pos: 0,
					text: "Parent",
				},
				"/root",
				"semantic",
			),
		).toEqual({
			code: "TS1234",
			kind: "semantic",
			source: "typescript",
			text: "\u001B[90mTS1234\u001B[0m: Parent\n  Child\n    Grandchild",
		});
	});

	it("formats multiline gapped spans, nested chains, and related information exactly", () => {
		const diagnostic: Diagnostic = {
			category: 0,
			code: 1234,
			end: 44,
			endPosition: { character: 7, line: 5 },
			fileName: toRootedFilePath("/root/source.ts", undefined),
			messageChain: [
				{
					category: 1,
					code: 1234,
					end: 0,
					messageChain: [
						{ category: 1, code: 1234, end: 0, pos: 0, text: "Deep detail" },
					],
					pos: 0,
					text: "Nested detail",
				},
			],
			pos: 2,
			relatedInformation: [
				{
					category: 3,
					code: 1235,
					end: 5,
					endPosition: { character: 5, line: 0 },
					fileName: toRootedFilePath("/root/related.ts", undefined),
					pos: 0,
					sourceLines: [{ line: 0, text: "value   " }],
					startPosition: { character: 0, line: 0 },
					text: "Related detail",
				},
			],
			sourceLines: [
				{ line: 0, text: "  first   " },
				{ line: 1, text: "second" },
				{ line: 4, text: "fifth" },
				{ line: 5, text: "last       " },
			],
			startPosition: { character: 2, line: 0 },
			text: "Top message",
		};

		expect(
			convertTypeScriptDiagnosticToLanguageReport(
				diagnostic,
				"/root",
				"semantic",
			),
		).toEqual({
			code: "TS1234",
			kind: "semantic",
			range: { begin: 2, end: 44 },
			source: "typescript",
			text: "\u001B[96msource.ts\u001B[0m:\u001B[93m1\u001B[0m:\u001B[93m3\u001B[0m - \u001B[90mTS1234\u001B[0m: Top message\n  Nested detail\n    Deep detail\n\n\u001B[7m  1\u001B[0m   first\n\u001B[7m   \u001B[0m \u001B[91m  ~~~~~\u001B[0m\n\u001B[7m  2\u001B[0m second\n\u001B[7m   \u001B[0m \u001B[91m~~~~~~\u001B[0m\n\u001B[7m...\u001B[0m \n\u001B[7m  5\u001B[0m fifth\n\u001B[7m   \u001B[0m \u001B[91m~~~~~\u001B[0m\n\u001B[7m  6\u001B[0m last\n\u001B[7m   \u001B[0m \u001B[91m~~~~\u001B[0m\n\n \u001B[96mrelated.ts\u001B[0m:\u001B[93m1\u001B[0m:\u001B[93m1\u001B[0m\n  \u001B[7m1\u001B[0m value\n  \u001B[7m \u001B[0m \u001B[96m~~~~~\u001B[0m\n  Related detail",
		});
	});

	it("omits a range and source context for a global diagnostic", () => {
		expect(
			convertTypeScriptDiagnosticToLanguageReport(
				{
					category: 1,
					code: 9999,
					end: 0,
					pos: 0,
					text: "Global error",
				},
				"/root",
				"semantic",
			),
		).toEqual({
			code: "TS9999",
			kind: "semantic",
			source: "typescript",
			text: "\u001B[90mTS9999\u001B[0m: Global error",
		});
	});

	it("prefixes the code with the diagnostic's source when a content mapper reports it", () => {
		const report = convertTypeScriptDiagnosticToLanguageReport(
			{
				category: 1,
				code: 1006,
				end: 5,
				fileName: toRootedFilePath("/root/Component.astro", undefined),
				pos: 0,
				source: "astro",
				startPosition: { character: 0, line: 0 },
				text: "Unterminated attribute",
			},
			"/root",
			"semantic",
		);

		expect(report).toMatchObject({ code: "ASTRO1006", source: "astro" });
		expect(stripVTControlCharacters(report.text)).toBe(
			"Component.astro:1:1 - ASTRO1006: Unterminated attribute",
		);
	});

	it("displays the file location relative to the current directory", () => {
		const report = convertTypeScriptDiagnosticToLanguageReport(
			{
				category: 1,
				code: 1234,
				end: 5,
				fileName: toRootedFilePath("/root/src/a.ts", undefined),
				pos: 4,
				startPosition: { character: 4, line: 0 },
				text: "TypeScript diagnostic",
			},
			"/root",
			"semantic",
		);

		expect(stripVTControlCharacters(report.text)).toMatch(
			/^src\/a\.ts:1:5 - TS1234/,
		);
	});
});
