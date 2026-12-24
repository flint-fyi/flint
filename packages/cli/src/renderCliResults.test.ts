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
			vi.mocked(runFormatter).mockResolvedValue({
				cache: undefined,
				results: formattingResults,
			});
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

	it("writes the cache with the formatter's cache data before rendering when formatting succeeds", async () => {
		const cache = {
			configs: {},
			formatted: new Set(["/root/broken.ts"]),
			name: "prettier",
		};
		vi.mocked(runFormatter).mockResolvedValue({
			cache,
			results: {
				clean: new Set(["/root/broken.ts"]),
				dirty: new Set(),
				failed: new Map(),
				written: false,
			},
		});
		const render = vi.fn();
		const writeCache = vi.fn(() => Promise.resolve());

		await renderCliResults(
			createVFSLinterHost({ caseSensitive: true, cwd: "/root" }),
			lintResults,
			{ announce: vi.fn(), onQuit: vi.fn(), render },
			{},
			{ ignoreCache: false, startTime: 0, writeCache },
		);

		expect(writeCache).toHaveBeenCalledExactlyOnceWith(cache);
		expect(writeCache).toHaveBeenCalledBefore(render);
	});

	it.each([
		["succeeds", () => Promise.resolve()],
		["also throws", () => Promise.reject(new Error("ENOSPC"))],
	])(
		"throws the formatter's error when formatting throws and writing the cache without formatter data %s",
		async (_, implementation) => {
			const error = new Error("EACCES");
			vi.mocked(runFormatter).mockRejectedValue(error);
			const writeCache = vi.fn(implementation);

			await expect(
				renderCliResults(
					createVFSLinterHost({ caseSensitive: true, cwd: "/root" }),
					lintResults,
					{ announce: vi.fn(), onQuit: vi.fn(), render: vi.fn() },
					{},
					{ ignoreCache: false, startTime: 0, writeCache },
				),
			).rejects.toBe(error);
			expect(writeCache).toHaveBeenCalledExactlyOnceWith(undefined);
		},
	);
});
