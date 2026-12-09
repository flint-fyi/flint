import { afterEach, describe, expect, it, vi } from "vitest";

import { presentLanguageReports } from "./presentLanguageReports.ts";

describe(presentLanguageReports, () => {
	afterEach(() => {
		vi.unstubAllEnvs();
	});

	it("prefixes each report with its file path and one-indexed location", () => {
		vi.stubEnv("NO_COLOR", "1");
		vi.stubEnv("FORCE_COLOR", undefined);
		const output = Array.from(
			presentLanguageReports([
				{
					file: { filePath: "src/first.json", text: "{\n  [1, 2]\n}" },
					languageReports: [
						{ range: { begin: 4, end: 5 }, text: "Unexpected token." },
						{ text: "Could not parse." },
					],
				},
				{
					file: { filePath: "src/second.json", text: "{}" },
					languageReports: [
						{ range: { begin: 0, end: 2 }, text: "Expected an array." },
					],
				},
			]),
		).join("");

		expect(output).toBe(
			[
				"",
				"⚠️  Additionally found 3 language reports:",
				"",
				"src/first.json:2:3 - Unexpected token.",
				"src/first.json - Could not parse.",
				"src/second.json:1:1 - Expected an array.",
				"",
				"",
			].join("\n"),
		);
	});

	it("renders nothing without language reports", () => {
		expect(
			Array.from(
				presentLanguageReports([
					{
						file: { filePath: "src/first.json", text: "{}" },
						languageReports: [],
					},
				]),
			),
		).toEqual([]);
	});
});
