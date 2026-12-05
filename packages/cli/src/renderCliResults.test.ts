import { describe, expect, it, vi } from "vitest";

import { createVFSLinterHost, type LintResults } from "@flint.fyi/core";

import { runFormatter } from "./formatting/runFormatter.ts";
import { renderCliResults } from "./renderCliResults.ts";

vi.mock("./formatting/runFormatter.ts", () => ({ runFormatter: vi.fn() }));

const lintResults: LintResults = {
	allFilePaths: new Set(["/root/broken.ts"]),
	allFileResults: new Map(),
	cached: undefined,
	ruleCount: 0,
};

describe(renderCliResults, () => {
	it.each([
		[new Map<string, string>(), 0],
		[new Map([["/root/broken.ts", "Unexpected token (1:1)"]]), 1],
	])(
		"renders results and exits based on files the formatter failed on: %o",
		async (failed, exitCode) => {
			const formattingResults = {
				clean: new Set<string>(),
				dirty: new Set<string>(),
				failed,
				written: false,
			};
			vi.mocked(runFormatter).mockResolvedValue(formattingResults);
			const render = vi.fn();

			expect(
				await renderCliResults(
					createVFSLinterHost({ caseSensitive: true, cwd: "/root" }),
					lintResults,
					{ announce: vi.fn(), onQuit: vi.fn(), render },
					{},
					{ ignoreCache: false, startTime: 0 },
				),
			).toBe(exitCode);
			expect(render).toHaveBeenCalledWith(
				expect.objectContaining({ formattingResults, lintResults }),
			);
		},
	);
});
