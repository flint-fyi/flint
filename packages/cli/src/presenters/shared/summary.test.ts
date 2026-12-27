import { afterEach, describe, expect, it, vi } from "vitest";

import { presentSummary } from "./summary.ts";

describe(presentSummary, () => {
	afterEach(() => {
		vi.unstubAllEnvs();
	});

	it("lists files the formatter could not format", () => {
		vi.stubEnv("NO_COLOR", "1");
		vi.stubEnv("FORCE_COLOR", undefined);
		const output = Array.from(
			presentSummary(
				{ all: 0, files: 0, fixable: 0 },
				{
					duration: 12,
					formattingResults: {
						clean: new Set(),
						dirty: new Set(),
						failed: new Map([
							["src/first.ts", "Missing catch or finally clause (1:61)"],
							["src/second.ts", "Unexpected token (2:3)"],
						]),
						written: false,
					},
					languageReportFiles: [],
					lintResults: {
						allFilePaths: new Set(["src/first.ts", "src/second.ts"]),
						allFileResults: new Map(),
						cached: undefined,
						ruleCount: 1,
					},
				},
			),
		).join("");

		expect(output).toBe(
			[
				"No linting issues found.",
				"",
				"✖ Could not format 2 files:",
				"  src/first.ts: Missing catch or finally clause (1:61)",
				"  src/second.ts: Unexpected token (2:3)",
				"",
				"Finished in 12ms on 2 files with 1 rule.",
				"",
			].join("\n"),
		);
	});
});
