import { describe, expect, it } from "vitest";

import type { FileResults } from "../types/linting.ts";
import { resolveChangesByFile } from "./resolveChangesByFile.ts";

describe(resolveChangesByFile, () => {
	it("keeps each fix and each requested suggestion's changes per file as one change set", () => {
		const filesResults = new Map<string, FileResults>([
			[
				"/root/source.ts",
				{
					dependencies: new Set<string>(),
					languageReports: [],
					reports: [
						{
							about: { id: "example" },
							fix: [
								{ range: { begin: 0, end: 0 }, text: "(" },
								{ range: { begin: 5, end: 5 }, text: ")" },
							],
							message: { primary: "", secondary: [], suggestions: [] },
							range: {
								begin: { column: 0, line: 0, raw: 0 },
								end: { column: 5, line: 0, raw: 5 },
							},
							suggestions: [
								{
									files: {
										"/root/other.ts": [
											{ range: { begin: 0, end: 1 }, text: "b" },
										],
										"/root/source.ts": [
											{ range: { begin: 6, end: 7 }, text: "c" },
											{ range: { begin: 8, end: 9 }, text: "d" },
										],
									},
									id: "requested",
								},
								{
									id: "unrequested",
									range: { begin: 10, end: 11 },
									text: "e",
								},
							],
						},
					],
				},
			],
		]);

		expect(
			resolveChangesByFile(filesResults, new Set(["example:requested"])),
		).toEqual([
			[
				"/root/source.ts",
				[
					[
						{ range: { begin: 0, end: 0 }, text: "(" },
						{ range: { begin: 5, end: 5 }, text: ")" },
					],
					[
						{
							filePath: "/root/source.ts",
							range: { begin: 6, end: 7 },
							text: "c",
						},
						{
							filePath: "/root/source.ts",
							range: { begin: 8, end: 9 },
							text: "d",
						},
					],
				],
			],
			[
				"/root/other.ts",
				[
					[
						{
							filePath: "/root/other.ts",
							range: { begin: 0, end: 1 },
							text: "b",
						},
					],
				],
			],
		]);
	});
});
