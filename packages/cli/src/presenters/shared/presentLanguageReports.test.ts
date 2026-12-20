import { stripVTControlCharacters } from "node:util";

import { describe, expect, it } from "vitest";

import type { FileResults } from "@flint.fyi/core";

import { presentLanguageReports } from "./presentLanguageReports.ts";

function createFileResults(...texts: string[]): FileResults {
	return {
		dependencies: new Set(),
		languageReports: texts.map((text) => ({ kind: "semantic", text })),
		reports: [],
	};
}

function present(filesResults: Map<string, FileResults>): string {
	return stripVTControlCharacters(
		Array.from(presentLanguageReports(filesResults)).join(""),
	);
}

describe(presentLanguageReports, () => {
	it("presents nothing when no file has language reports", () => {
		expect(
			present(
				new Map([
					["src/a.ts", createFileResults()],
					["src/b.ts", createFileResults()],
				]),
			),
		).toBe("");
	});

	it("presents a single language report with a singular label", () => {
		expect(
			present(
				new Map([
					["src/a.ts", createFileResults()],
					["src/b.ts", createFileResults("Cannot find module 'b'.")],
				]),
			),
		).toBe(
			"\n⚠️  Additionally found 1 language report:\n\nCannot find module 'b'.\n\n",
		);
	});

	it("presents language reports from every file in order with a plural label", () => {
		expect(
			present(
				new Map([
					[
						"src/a.ts",
						createFileResults(
							"Cannot find module 'a'.",
							"Type 'string' is not assignable to type 'number'.",
						),
					],
					["src/b.ts", createFileResults()],
					["src/c.ts", createFileResults("Cannot find name 'c'.")],
				]),
			),
		).toBe(
			[
				"\n⚠️  Additionally found 3 language reports:\n\n",
				"Cannot find module 'a'.\n",
				"Type 'string' is not assignable to type 'number'.\n",
				"Cannot find name 'c'.\n",
				"\n",
			].join(""),
		);
	});
});
