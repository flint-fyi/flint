import { describe, expect, it } from "vitest";

import { resolveChangeSets } from "./resolveChangeSets.ts";

describe(resolveChangeSets, () => {
	it("keeps each fix and each requested suggestion as one change set across its files", () => {
		const filesResults = new Map([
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
			resolveChangeSets(filesResults, new Set(["example:requested"])),
		).toEqual([
			new Map([
				[
					"/root/source.ts",
					{
						patches: [
							{ range: { begin: 0, end: 0 }, text: "(" },
							{ range: { begin: 5, end: 5 }, text: ")" },
						],
					},
				],
			]),
			new Map([
				[
					"/root/other.ts",
					{ patches: [{ range: { begin: 0, end: 1 }, text: "b" }] },
				],
				[
					"/root/source.ts",
					{
						patches: [
							{ range: { begin: 6, end: 7 }, text: "c" },
							{ range: { begin: 8, end: 9 }, text: "d" },
						],
					},
				],
			]),
		]);
	});
});
