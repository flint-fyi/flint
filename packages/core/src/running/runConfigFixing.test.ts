import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { cacheStorageSchema } from "../cache/cacheFormat.ts";
import { createVFSLinterHost } from "../host/createVFSLinterHost.ts";
import { createLanguage } from "../languages/createLanguage.ts";
import { getFileVisitorSubscriptions } from "../languages/groupFileVisitors.ts";
import { RuleCreator } from "../rules/RuleCreator.ts";
import type { Fix } from "../types/changes.ts";
import type { LanguageReport } from "../types/languages.ts";
import type { CharacterReportRange } from "../types/ranges.ts";
import { runConfig } from "./runConfig.ts";
import { runConfigFixing } from "./runConfigFixing.ts";

const filePath = "/root/file.txt";
const cacheLocation = "/root/cache.json";
const host = createVFSLinterHost({ caseSensitive: true, cwd: "/root" });
const writeFile = vi.spyOn(host, "writeFile");
const visit = vi.fn();
const getFix = vi.fn((): Fix[] => []);
const getLanguageReports = vi.fn((): LanguageReport[] => []);
const adjustReportRange = vi.fn(
	(range: CharacterReportRange): CharacterReportRange | null => range,
);
const fixes: Fix[] = [
	{ range: { begin: 1, end: 2 }, text: "B" },
	{ range: { begin: 2, end: 3 }, text: "C" },
];
const language = createLanguage<{ text: string }>({
	about: { name: "test" },
	createFileFactory: () => ({
		createFile: (about) => ({
			about,
			adjustReportRange,
			getLanguageReports,
			runFileVisitors({ enter }): void {
				visit();
				for (const subscription of getFileVisitorSubscriptions(enter, "text") ??
					[]) {
					subscription(about.sourceText);
				}
			},
			services: {},
		}),
	}),
});
const ruleCreator = new RuleCreator({
	docs: (ruleId) => `https://example.com/${ruleId}`,
	pluginId: "test",
	presets: [],
});
const rule = ruleCreator.createRule(language, {
	about: { description: "Test fixes", id: "test" },
	messages: {
		test: { primary: "Test report", secondary: [], suggestions: [] },
	},
	setup: (context) => ({
		visitors: {
			text(sourceText): void {
				if (sourceText === "abc") {
					context.report({
						fix: getFix(),
						message: "test",
						range: { begin: 0, end: 1 },
					});
				}
			},
		},
	}),
});
const config = {
	filePath: "/root/flint.config.ts",
	use: [{ files: ["*.txt"], rules: [rule] }],
};
const options = {
	cacheLocation,
	ignoreCache: true,
	requestedSuggestions: new Set<string>(),
	skipLanguageReports: false,
};

describe(runConfigFixing, () => {
	beforeEach(() => {
		getFix.mockReset();
		getLanguageReports.mockReset();
		adjustReportRange.mockReset();
		host.vfsUpsertFile(filePath, "abc");
	});

	it("does not write or repeat fixing for explicit empty fixes", async () => {
		const results = await runConfigFixing(config, host, options);

		expect(visit).toHaveBeenCalledTimes(1);
		expect(results.changed).toEqual(new Set());
		expect(host.readFileSync(filePath)).toBe("abc");
		expect(writeFile).toHaveBeenCalledExactlyOnceWith(
			cacheLocation,
			expect.any(String),
		);
		expect(
			results.allFileResults.get(filePath)?.reports.map((report) => report.fix),
		).toEqual([[]]);
	});

	it("does not write or repeat fixing when source mapping filters out all fixes", async () => {
		getFix.mockReturnValue(fixes);
		adjustReportRange
			.mockReturnValue(null)
			.mockReturnValueOnce({ begin: 0, end: 1 });

		const results = await runConfigFixing(config, host, options);

		expect(visit).toHaveBeenCalledTimes(1);
		expect(results.changed).toEqual(new Set());
		expect(host.readFileSync(filePath)).toBe("abc");
		expect(writeFile).toHaveBeenCalledExactlyOnceWith(
			cacheLocation,
			expect.any(String),
		);
		expect(
			results.allFileResults.get(filePath)?.reports.map((report) => report.fix),
		).toEqual([[]]);
	});

	it.each([10, 11])(
		"verifies final contents after ten writes when convergence needs %d writes",
		async (limit) => {
			const skipLanguageReports = limit === 10;
			getLanguageReports.mockReturnValue([
				{ kind: "semantic", text: "Language report" },
			]);
			const fixingHost = createVFSLinterHost({
				caseSensitive: true,
				cwd: "/root",
			});
			const writeFixingFile = vi.spyOn(fixingHost, "writeFile");
			const cachedFilePath = "/root/cached.txt";
			fixingHost.vfsUpsertFile(filePath, "0");
			fixingHost.vfsUpsertFile(cachedFilePath, "5");
			fixingHost.vfsUpsertFile(config.filePath, "");
			fixingHost.vfsUpsertFile("package.json", "{}");
			fixingHost.vfsUpsertFile(
				cacheLocation,
				cacheStorageSchema.encode({
					configs: {
						[config.filePath]: Date.now(),
						"package.json": Date.now(),
					},
					files: { [cachedFilePath]: { timestamp: Date.now() } },
					skipLanguageReports,
				}),
			);
			const incrementRule = ruleCreator.createRule(language, {
				about: { description: "Increment numbers", id: "increment" },
				messages: {
					increment: {
						primary: "Increment {{ value }}",
						secondary: ["The number is below the limit."],
						suggestions: ["Increment the number."],
					},
				},
				setup: (context) => ({
					visitors: {
						text(sourceText): void {
							if (Number(sourceText) >= limit) {
								return;
							}
							context.report({
								data: { value: sourceText },
								fix: {
									range: { begin: 0, end: sourceText.length },
									text: String(Number(sourceText) + 1),
								},
								message: "increment",
								range: { begin: 0, end: sourceText.length },
							});
						},
					},
				}),
			});

			const results = await runConfigFixing(
				{
					...config,
					cacheLocation: limit === 10 ? cacheLocation : "/root/unused.json",
					use: [{ files: ["*.txt"], rules: [incrementRule] }],
				},
				fixingHost,
				{
					...options,
					cacheLocation: limit === 10 ? undefined : cacheLocation,
					ignoreCache: false,
					skipLanguageReports,
				},
			);

			expect(fixingHost.readFileSync(filePath)).toBe("10");
			expect(results.changed).toEqual(new Set([filePath]));
			expect(results.allFileResults.get(filePath)?.languageReports).toEqual(
				skipLanguageReports
					? []
					: [{ kind: "semantic", text: "Language report" }],
			);
			expect(
				results.allFileResults
					.get(filePath)
					?.reports.map((report) => report.data),
			).toEqual(limit === 10 ? [] : [{ value: "10" }]);
			expect(fixingHost.readFileSync(cachedFilePath)).toBe("5");
			expect(results.allFileResults.get(cachedFilePath)?.reports).toEqual([]);
			expect(visit).toHaveBeenCalledTimes(11);
			expect(
				writeFixingFile.mock.calls.filter(
					([writtenPath]) => writtenPath === filePath,
				),
			).toHaveLength(10);
			const cache = cacheStorageSchema.decode(
				fixingHost.readFileSync(cacheLocation) ?? "",
			);
			expect(cache.skipLanguageReports).toBe(skipLanguageReports);
			expect(
				cache.files[filePath]?.reports?.map((report) => report.data) ?? [],
			).toEqual(limit === 10 ? [] : [{ value: "10" }]);
			expect(cache.files[cachedFilePath]?.reports).toBeUndefined();
			expect(fixingHost.readFileSync("/root/unused.json")).toBeUndefined();
		},
	);

	it("defers a fix that overlaps another report's fix to the next pass", async () => {
		const conflictingHost = createVFSLinterHost({
			caseSensitive: true,
			cwd: "/root",
		});
		const writeConflictingFile = vi.spyOn(conflictingHost, "writeFile");
		conflictingHost.vfsUpsertFile(filePath, "abc");
		const conflictingRule = ruleCreator.createRule(language, {
			about: { description: "Report overlapping fixes", id: "overlapping" },
			messages: {
				overlapping: {
					primary: "Overlapping report",
					secondary: [],
					suggestions: [],
				},
			},
			setup: (context) => ({
				visitors: {
					text(sourceText): void {
						if (sourceText === "abc") {
							context.report({
								fix: [
									{ range: { begin: 0, end: 0 }, text: "(" },
									{ range: { begin: 2, end: 2 }, text: ")" },
								],
								message: "overlapping",
								range: { begin: 0, end: 2 },
							});
						}

						if (!sourceText.endsWith("c")) {
							return;
						}

						const range = {
							begin: sourceText.length - 2,
							end: sourceText.length,
						};
						context.report({
							fix: { range, text: `${sourceText.slice(-2, -1)}d` },
							message: "overlapping",
							range,
						});
					},
				},
			}),
		});

		const results = await runConfigFixing(
			{ ...config, use: [{ files: ["*.txt"], rules: [conflictingRule] }] },
			conflictingHost,
			options,
		);

		expect(conflictingHost.readFileSync(filePath)).toBe("(ab)d");
		expect(
			writeConflictingFile.mock.calls
				.filter(([writtenPath]) => writtenPath === filePath)
				.map(([, contents]) => contents),
		).toEqual(["(ab)c", "(ab)d"]);
		expect(results.changed).toEqual(new Set([filePath]));
		expect(results.allFileResults.get(filePath)?.reports).toEqual([]);
	});

	it("writes nonempty fixes and lints the changed file again", async () => {
		getFix.mockReturnValue(fixes);

		const results = await runConfigFixing(config, host, options);

		expect(visit).toHaveBeenCalledTimes(2);
		expect(results.changed).toEqual(new Set([filePath]));
		expect(host.readFileSync(filePath)).toBe("aBC");
		expect(writeFile).toHaveBeenCalledTimes(2);
		expect(writeFile).toHaveBeenNthCalledWith(1, filePath, "aBC");
		expect(writeFile).toHaveBeenNthCalledWith(
			2,
			cacheLocation,
			expect.any(String),
		);
		expect(results.allFileResults.get(filePath)?.reports).toEqual([]);
	});

	it("does not apply fixes to a file edited after it was linted", async () => {
		getFix.mockImplementation(() => {
			host.vfsUpsertFile(filePath, "xyz");
			return fixes;
		});

		const results = await runConfigFixing(config, host, options);

		expect(results.changed).toEqual(new Set());
		expect(host.readFileSync(filePath)).toBe("xyz");
		expect(writeFile).toHaveBeenCalledExactlyOnceWith(
			cacheLocation,
			expect.any(String),
		);
	});

	describe("with cached fixes", () => {
		const cachedAt = 1000;

		async function cacheFixes(skipLanguageReports = false): Promise<void> {
			vi.spyOn(Date, "now").mockReturnValue(cachedAt);
			getFix.mockReturnValue(fixes);
			host.vfsUpsertFile(config.filePath, "");
			host.vfsUpsertFile("package.json", "{}");
			host.vfsUpsertFile(filePath, "abc");
			await runConfig(config, host, {
				cacheLocation,
				ignoreCache: true,
				skipLanguageReports,
			});
			visit.mockClear();
			writeFile.mockClear();
		}

		afterEach(() => {
			vi.restoreAllMocks();
		});

		it.each([false, true])(
			"re-lints before fixing when skipLanguageReports changes to %s",
			async (skipLanguageReports) => {
				getLanguageReports.mockReturnValue([
					{ kind: "semantic", text: "Language report" },
				]);
				await cacheFixes(!skipLanguageReports);

				const results = await runConfigFixing(config, host, {
					...options,
					ignoreCache: false,
					skipLanguageReports,
				});

				expect(results.cached).toBeUndefined();
				expect(visit).toHaveBeenCalledTimes(2);
				expect(host.readFileSync(filePath)).toBe("aBC");
				expect(
					results.allFileResults.get(filePath)?.languageReports,
				).toHaveLength(skipLanguageReports ? 0 : 1);
			},
		);

		it("applies them without re-linting when the file is untouched since caching", async () => {
			await cacheFixes();
			vi.spyOn(Date, "now").mockReturnValue(cachedAt + 1000);

			const results = await runConfigFixing(config, host, {
				...options,
				ignoreCache: false,
			});

			expect(results.changed).toEqual(new Set([filePath]));
			expect(host.readFileSync(filePath)).toBe("aBC");
			expect(visit).toHaveBeenCalledTimes(1);
		});

		it("skips them when the file was touched after caching", async () => {
			await cacheFixes();
			vi.spyOn(Date, "now").mockReturnValue(cachedAt + 1);
			const readFile = host.readFile.bind(host);
			vi.spyOn(host, "readFile").mockImplementation(async (path) => {
				if (path === filePath) {
					host.vfsUpsertFile(filePath, "xyz");
				}
				return await readFile(path);
			});

			const results = await runConfigFixing(config, host, {
				...options,
				ignoreCache: false,
			});

			expect(visit).not.toHaveBeenCalled();
			expect(results.changed).toEqual(new Set());
			expect(host.readFileSync(filePath)).toBe("xyz");
		});
	});

	it("caches post-fix results for files whose fixes came from the cache", async () => {
		getFix.mockReturnValue(fixes);
		host.vfsUpsertFile(config.filePath, "");
		host.vfsUpsertFile("package.json", "{}");
		await runConfig(config, host, { cacheLocation, ignoreCache: true });
		visit.mockClear();

		const results = await runConfigFixing(config, host, {
			...options,
			ignoreCache: false,
		});
		const cache = cacheStorageSchema.decode(
			host.readFileSync(cacheLocation) ?? "",
		);

		expect(visit).toHaveBeenCalledTimes(1);
		expect(results.changed).toEqual(new Set([filePath]));
		expect(host.readFileSync(filePath)).toBe("aBC");
		expect(cache.files[filePath]?.reports).toBeUndefined();
	});
});
