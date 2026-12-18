import { stripVTControlCharacters } from "node:util";

import { describe, expect, it } from "vitest";

import type { FileResults } from "@flint.fyi/core";

import { presentLanguageReports } from "./presentLanguageReports.ts";

function presentCount(count: number): string {
	const fileResults = {
		languageReports: Array.from({ length: count }, (_, index) => ({
			text: `Report ${index}`,
		})),
		reports: [],
	} as unknown as FileResults;

	return stripVTControlCharacters(
		Array.from(
			presentLanguageReports(new Map([["src/example.ts", fileResults]])),
		).join(""),
	);
}

describe(presentLanguageReports, () => {
	it.each([
		[1, "Additionally found 1 language report:"],
		[2, "Additionally found 2 language reports:"],
	])("labels %i language report(s)", (count, expected) => {
		expect(presentCount(count)).toContain(expected);
	});
});
