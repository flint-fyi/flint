/* eslint-disable perfectionist/sort-maps -- Map insertion order is part of the behavior under test. */
import { describe, expect, it, vi } from "vitest";
import z from "zod/v4";

import { createLanguage } from "../languages/createLanguage.ts";
import {
	getFileVisitorSubscriptions,
	type GroupedFileVisitors,
} from "../languages/groupFileVisitors.ts";
import { RuleCreator } from "../rules/RuleCreator.ts";
import type { LinterHost } from "../types/host.ts";
import type {
	FileAboutData,
	Language,
	LanguageFile,
} from "../types/languages.ts";
import type { AnyRule } from "../types/rules.ts";
import { runRules } from "./runRules.ts";
import type { LanguageAndFile } from "./types.ts";

const host = {} as LinterHost;

const messages = {
	message: { primary: "Message.", secondary: [], suggestions: [] },
};

const ruleCreator = new RuleCreator({
	docs: (ruleId) => `https://example.com/${ruleId}`,
	pluginId: "test",
	presets: [],
});

function createFile(
	language: Language<object, { marker: string }>,
	filePath: string,
	marker: string,
	adjustReportRange?: () => null,
): LanguageFile {
	const file = language.createFileFactory(host).createFile({
		filePath,
		filePathAbsolute: filePath,
		sourceText: marker,
	});

	if (adjustReportRange) {
		file.adjustReportRange = adjustReportRange;
	}

	return file;
}

/**
 * Creates file factories whose files use their source text as their marker service.
 */
function createMarkerFileFactory(onRunFileVisitors?: () => void) {
	return () => ({
		createFile: ({ filePath, sourceText }: FileAboutData) => {
			const about = {
				filePath,
				filePathAbsolute: filePath,
				sourceText: "node",
			};

			return {
				about,
				runFileVisitors: ({ enter }: GroupedFileVisitors<{ Node: string }>) => {
					onRunFileVisitors?.();
					for (const subscription of getFileVisitorSubscriptions(
						enter,
						"Node",
					) ?? []) {
						subscription(about.sourceText);
					}
				},
				services: { marker: sourceText },
			};
		},
	});
}

function createStubLanguage() {
	return createLanguage({
		about: { name: "stub" },
		createFileFactory: vi.fn(),
	});
}

describe(runRules, () => {
	it("orders reports and shares parsed options when rules visit multiple files", async () => {
		const visited: { marker: string; options: unknown }[] = [];
		const runFileVisitors = vi.fn();
		const language = createLanguage<{ Node: string }, { marker: string }>({
			about: { name: "test" },
			createFileFactory: createMarkerFileFactory(runFileVisitors),
		});
		const firstFile = createFile(language, "/first.ts", "first");
		const filteredFile = createFile(
			language,
			"/filtered.ts",
			"filtered",
			() => null,
		);
		const disabledFile = createFile(language, "/disabled.ts", "disabled");
		const firstRule = ruleCreator.createRule(language, {
			about: { description: "", id: "first" },
			messages,
			options: { value: z.string().default("default") },
			setup(context) {
				context.report({
					filePath: firstFile.about.filePath,
					message: "message",
					range: { begin: 0, end: 1 },
				});

				return {
					teardown() {
						context.report({
							filePath: firstFile.about.filePath,
							message: "message",
							range: { begin: 0, end: 1 },
						});
						return;
					},
					visitors: {
						Node(_node, services) {
							visited.push(services);
							context.report({
								message: "message",
								range: { begin: 0, end: 1 },
							});
						},
					},
				};
			},
		});
		const secondRule = ruleCreator.createRule(language, {
			about: { description: "", id: "second" },
			messages,
			setup(context) {
				return {
					visitors: {
						Node() {
							context.report({
								message: "message",
								range: { begin: 0, end: 1 },
							});
						},
					},
				};
			},
		});
		const setupOnlyRule = ruleCreator.createRule(language, {
			about: { description: "", id: "setupOnly" },
			messages,
			setup: vi.fn(),
		});
		const otherLanguage = createLanguage<{ Node: string }, { marker: string }>({
			about: { name: "other" },
			createFileFactory: createMarkerFileFactory(),
		});
		const options = {};
		const languageFilesByFilePath = new Map<string, LanguageAndFile[]>([
			["/first.ts", [{ file: firstFile, language }]],
			["/filtered.ts", [{ file: filteredFile, language }]],
			["/disabled.ts", [{ file: disabledFile, language }]],
			[
				"/other.ts",
				[
					{
						file: createFile(otherLanguage, "/other.ts", "other"),
						language: otherLanguage,
					},
				],
			],
		]);
		const rulesOptionsByFile = new Map<AnyRule, Map<string, object>>([
			[
				firstRule,
				new Map([
					["/first.ts", options],
					["/filtered.ts", options],
				]),
			],
			[secondRule, new Map([["/first.ts", {}]])],
			[setupOnlyRule, new Map([["/first.ts", {}]])],
		]);

		const { reportsByFilePath } = await runRules(
			languageFilesByFilePath,
			rulesOptionsByFile,
			host,
		);

		expect(runFileVisitors).toHaveBeenCalledTimes(2);
		expect(visited).toEqual([
			{ marker: "first", options: { value: "default" } },
			{ marker: "filtered", options: { value: "default" } },
		]);
		expect(visited[0]?.options).toBe(visited[1]?.options);
		expect(
			reportsByFilePath.get("/first.ts").map((report) => report.about.id),
		).toEqual(["test/first", "test/first", "test/first", "test/second"]);
		expect(reportsByFilePath.get("/filtered.ts")).toEqual([]);
	});

	it("doesn't visit files that failed to parse", async () => {
		const language = createLanguage<{ Node: string }, { marker: string }>({
			about: { name: "unparsed" },
			createFileFactory: () => ({
				createFile: (about: FileAboutData) => ({
					about,
					getLanguageReports: () => [
						{ kind: "syntax" as const, text: "Parse error." },
					],
				}),
			}),
		});
		const visitor = vi.fn();
		const rule = ruleCreator.createRule(language, {
			about: { description: "", id: "unparsed" },
			messages,
			setup() {
				return { visitors: { Node: visitor } };
			},
		});
		const file = language.createFileFactory(host).createFile({
			filePath: "/file.json",
			filePathAbsolute: "/file.json",
			sourceText: "{",
		});

		const { reportsByFilePath } = await runRules(
			new Map([["/file.json", [{ file, language }]]]),
			new Map([[rule, new Map([["/file.json", {}]])]]),
			host,
		);

		expect(visitor).not.toHaveBeenCalled();
		expect(reportsByFilePath.get("/file.json")).toEqual([]);
	});

	it("visits files that parsed with language reports", async () => {
		const languageReports = [
			{ kind: "syntax" as const, text: "Recovered from a parse error." },
		];
		const language = createLanguage<{ Node: string }, { marker: string }>({
			about: { name: "recovered" },
			createFileFactory: () => ({
				createFile: (about: FileAboutData) => ({
					about,
					getLanguageReports: () => languageReports,
					runFileVisitors: ({
						enter,
					}: GroupedFileVisitors<{ Node: string }>) => {
						for (const subscription of getFileVisitorSubscriptions(
							enter,
							"Node",
						) ?? []) {
							subscription(about.sourceText);
						}
					},
					services: { marker: about.sourceText },
				}),
			}),
		});
		const visitor = vi.fn();
		const rule = ruleCreator.createRule(language, {
			about: { description: "", id: "recovered" },
			messages,
			setup() {
				return { visitors: { Node: visitor } };
			},
		});
		const file = language.createFileFactory(host).createFile({
			filePath: "/file.yaml",
			filePathAbsolute: "/file.yaml",
			sourceText: "recovered",
		});

		await runRules(
			new Map([["/file.yaml", [{ file, language }]]]),
			new Map([[rule, new Map([["/file.yaml", {}]])]]),
			host,
		);

		expect(file.getLanguageReports?.(host)).toBe(languageReports);
		expect(visitor).toHaveBeenCalledWith("recovered", expect.anything());
	});

	it("uses each file's current source text for report coordinates across runs", async () => {
		const language = createLanguage<{ Node: string }, { marker: string }>({
			about: { name: "test" },
			createFileFactory: createMarkerFileFactory(),
		});
		const rule = ruleCreator.createRule(language, {
			about: { description: "", id: "coordinates" },
			messages,
			setup(context) {
				return {
					visitors: {
						Node() {
							context.report({
								message: "message",
								range: { begin: 3, end: 6 },
							});
						},
					},
				};
			},
		});
		const file = createFile(language, "/file.ts", "first");
		const replacement = createFile(language, "/file.ts", "replacement");
		for (const [currentFile, sourceText, begin, end] of [
			[file, "a\r\nbc\nxyz", { column: 0, line: 1 }, { column: 0, line: 2 }],
			[file, "abcd\nef", { column: 3, line: 0 }, { column: 1, line: 1 }],
			[replacement, "a\nbcdef", { column: 1, line: 1 }, { column: 4, line: 1 }],
		] as const) {
			currentFile.about.sourceText = sourceText;
			const { reportsByFilePath } = await runRules(
				new Map([["/file.ts", [{ file: currentFile, language }]]]),
				new Map([[rule, new Map([["/file.ts", {}]])]]),
				host,
			);

			expect(
				reportsByFilePath.get("/file.ts").map((report) => report.range),
			).toEqual([{ begin: { ...begin, raw: 3 }, end: { ...end, raw: 6 } }]);
		}
	});

	it("throws when setup reports without a file path", async () => {
		const language = createStubLanguage();
		const rule = ruleCreator.createRule(language, {
			about: { description: "", id: "missingFile" },
			messages,
			setup(context) {
				context.report({
					message: "message",
					range: { begin: 0, end: 0 },
				});
			},
		});

		await expect(
			runRules(new Map(), new Map([[rule, new Map()]]), host),
		).rejects.toThrow('Rule "missingFile" reported on file "undefined"');
	});

	it("throws when teardown reports on a file outside the lint run", async () => {
		const language = createStubLanguage();
		const rule = ruleCreator.createRule(language, {
			about: { description: "", id: "unknownFile" },
			messages,
			setup(context) {
				return {
					teardown() {
						context.report({
							filePath: "/unknown.ts",
							message: "message",
							range: { begin: 0, end: 0 },
						});
						return;
					},
				};
			},
		});

		await expect(
			runRules(new Map(), new Map([[rule, new Map()]]), host),
		).rejects.toThrow('Rule "unknownFile" reported on file "/unknown.ts"');
	});
});
