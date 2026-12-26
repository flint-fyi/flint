import { afterEach, describe, expect, it, vi } from "vitest";

import { presentLanguageReports } from "./presentLanguageReports.ts";

describe(presentLanguageReports, () => {
	afterEach(() => {
		vi.unstubAllEnvs();
	});

	it("prefixes each report with its location and follows it with a code frame", () => {
		vi.stubEnv("NO_COLOR", "1");
		vi.stubEnv("FORCE_COLOR", undefined);
		const output = Array.from(
			presentLanguageReports([
				{
					file: { filePath: "src/first.json", text: "{\n  [1, 2]\n}" },
					languageReports: [
						{
							code: "TS1005",
							kind: "syntax",
							range: { begin: 4, end: 5 },
							text: "Unexpected token.",
						},
						{
							kind: "syntax",
							range: { begin: 12, end: 12 },
							text: "Unexpected end.",
						},
						{ kind: "syntax", text: "Could not parse." },
					],
				},
				{
					file: { filePath: "src/second.json", text: "{}" },
					languageReports: [
						{
							kind: "semantic",
							range: { begin: 0, end: 2 },
							text: "Expected an array.",
						},
					],
				},
			]),
		).join("");

		expect(output).toBe(
			[
				"",
				"⚠️  Additionally found 4 language reports:",
				"",
				"src/first.json:2:3 - TS1005: Unexpected token.",
				"",
				"2   [1, 2]",
				"    ~",
				"src/first.json:3:2 - Unexpected end.",
				"",
				"3 }",
				"   ~",
				"src/first.json - Could not parse.",
				"src/second.json:1:1 - Expected an array.",
				"",
				"1 {}",
				"  ~~",
				"",
				"",
			].join("\n"),
		);
	});

	it("uses a singular label for one language report", () => {
		vi.stubEnv("NO_COLOR", "1");
		vi.stubEnv("FORCE_COLOR", undefined);
		const output = Array.from(
			presentLanguageReports([
				{
					file: { filePath: "src/b.ts", text: "" },
					languageReports: [
						{ kind: "semantic", text: "Cannot find module 'b'." },
					],
				},
			]),
		).join("");

		expect(output).toBe(
			"\n⚠️  Additionally found 1 language report:\n\nsrc/b.ts - Cannot find module 'b'.\n\n",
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
