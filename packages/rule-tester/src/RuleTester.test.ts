import assert from "node:assert/strict";

import { describe, expect, it, vi } from "vitest";

import {
	createLanguage,
	RuleCreator,
	type FileAboutData,
	type LanguageReports,
	type LinterHost,
	type RuleReport,
} from "@flint.fyi/core";

import {
	RuleTester,
	type RuleTesterOptions,
	type TestCases,
	type TesterSetupDescribe,
	type TesterSetupIt,
} from "./RuleTester.ts";

describe(RuleTester, () => {
	it("asserts that test cases contain no language reports by default", async () => {
		const getLanguageReports = vi.fn(() => [
			{ kind: "semantic" as const, text: "A language report." },
			{ kind: "syntax" as const, text: "Another language report." },
		]);

		await expect(createTestSetup({ getLanguageReports })()).rejects.toThrow(
			`Expected no language reports, but found 2:

A language report.

Another language report.`,
		);
		expect(getLanguageReports).toHaveBeenCalledOnce();
	});

	it("does not collect language reports when assertions are disabled", async () => {
		const getLanguageReports = vi.fn(() => [
			{ kind: "semantic" as const, text: "A language report." },
		]);

		await expect(
			createTestSetup({
				assertNoLanguageReports: false,
				getLanguageReports,
			})(),
		).resolves.toBeUndefined();
		expect(getLanguageReports).not.toHaveBeenCalled();
	});

	it("allows languages without language reports", async () => {
		await expect(createTestSetup({})()).resolves.toBeUndefined();
	});

	it("asserts that fixed output contains no language reports of any kind", async () => {
		const getLanguageReports = ({
			sourceText,
		}: FileAboutData): LanguageReports =>
			sourceText.includes("!")
				? [
						{
							kind: "semantic" as const,
							text: `Unexpected '!': ${sourceText}`,
						},
					]
				: [];
		const testSetup = (text: string) =>
			createTestSetup({
				getLanguageReports,
				reportsBySourceText: {
					abc: {
						fix: { range: { begin: 1, end: 2 }, text },
						message: "",
						range: { begin: 0, end: 1 },
						suggestions: [
							{ id: "local", range: { begin: 2, end: 3 }, text: "!" },
						],
					},
				},
				testCases: {
					invalid: [
						{
							code: "abc",
							output: `a${text}c`,
							snapshot: "abc\n~\n",
							suggestions: [{ id: "local", updated: "ab!" }],
						},
					],
					valid: [],
				},
			})();

		await expect(testSetup("-")).resolves.toBeUndefined();
		await expect(testSetup("!")).rejects.toThrow(
			"Expected no language reports in the fixed `output`, but found 1:\n\nUnexpected '!': a!c",
		);
		await expect(
			createTestSetup({
				getLanguageReports,
				reportsBySourceText: {
					"a-c": {
						fix: { range: { begin: 1, end: 2 }, text: "!" },
						message: "",
						range: { begin: 0, end: 1 },
					},
					abc: {
						fix: { range: { begin: 1, end: 2 }, text: "-" },
						message: "",
						range: { begin: 0, end: 1 },
					},
				},
				testCases: {
					invalid: [
						{ code: "abc", output: ["a-c", "a!c"], snapshot: "abc\n~\n" },
					],
					valid: [],
				},
			})(),
		).rejects.toThrow(
			"Expected no language reports in pass 2 of the fixed `output`, but found 1:\n\nUnexpected '!': a!c",
		);
	});

	it("asserts that suggestions contain no syntax language reports", async () => {
		const testSetup = (updated: string) =>
			createTestSetup({
				getLanguageReports: ({ sourceText }) =>
					sourceText === "abc"
						? []
						: [
								...(sourceText.includes("!")
									? [{ kind: "syntax" as const, text: "Unexpected '!'." }]
									: []),
								{ kind: "semantic", text: "A semantic report." },
							],
				report: {
					message: "",
					range: { begin: 0, end: 1 },
					suggestions: [
						{
							id: "local",
							range: { begin: 1, end: 2 },
							text: updated[1] ?? "",
						},
					],
				},
				testCases: {
					invalid: [
						{
							code: "abc",
							snapshot: "abc\n~\n",
							suggestions: [{ id: "local", updated }],
						},
					],
					valid: [],
				},
			})();

		await expect(testSetup("a-c")).resolves.toBeUndefined();
		await expect(testSetup("a!c")).rejects.toThrow(
			`Expected no language reports in the "local" suggestion, but found 1:\n\nUnexpected '!'.`,
		);
	});

	it("fails a test case that duplicates an earlier test case", async () => {
		const [first, second] = createTestSetups({
			testCases: { invalid: [], valid: ["let a;", { code: "let a;" }] },
		});
		assert.ok(first);
		assert.ok(second);

		await expect(first()).resolves.toBeUndefined();
		expect(second).toThrow(
			"Expected no duplicate test cases, but an earlier test case has the same code, fileName, files, and options.",
		);
	});

	it("fails a duplicate test case whose files use different property order", async () => {
		const [first, second] = createTestSetups({
			testCases: {
				invalid: [],
				valid: [
					{ code: "let a;", files: { "a.ts": "a", "b.ts": "b" } },
					{
						code: "let a;",
						files: Object.fromEntries([
							["b.ts", "b"],
							["a.ts", "a"],
						]),
					},
				],
			},
		});
		assert.ok(first);
		assert.ok(second);

		await expect(first()).resolves.toBeUndefined();
		expect(second).toThrow(
			"Expected no duplicate test cases, but an earlier test case has the same code, fileName, files, and options.",
		);
	});

	it("points a rejected test case at the describe call site", async () => {
		const error: unknown = await createTestSetup({
			testCases: {
				invalid: [{ code: "let a;", snapshot: "let b;" }],
				valid: [],
			},
		})().catch((error: unknown) => error);

		assert.ok(error instanceof Error);
		expect(error.message).toContain("Expected values to be strictly equal");
		expect(getFirstStackFrame(error)).toMatch(
			/^ {4}at createTestSetups \(.+RuleTester\.test\.ts:\d+:\d+\)$/,
		);
	});

	it("points a synchronously failing test case at the describe call site", async () => {
		const [first, second] = createTestSetups({
			testCases: { invalid: [], valid: ["let a;", "let a;"] },
		});
		assert.ok(first);
		assert.ok(second);
		await first();

		const error = getThrownError(second);

		assert.ok(error instanceof Error);
		expect(getFirstStackFrame(error)).toMatch(
			/^ {4}at createTestSetups \(.+RuleTester\.test\.ts:\d+:\d+\)$/,
		);
	});

	it("allows test cases with the same code and different file names", async () => {
		const [first, second] = createTestSetups({
			testCases: {
				invalid: [],
				valid: ["let a;", { code: "let a;", fileName: "other.ts" }],
			},
		});
		assert.ok(first);
		assert.ok(second);

		await expect(first()).resolves.toBeUndefined();
		await expect(second()).resolves.toBeUndefined();
	});

	it("allows an invalid test case with the same code as a valid test case", async () => {
		const [first, second] = createTestSetups({
			testCases: {
				invalid: [{ code: "let a;", snapshot: "let a;" }],
				valid: ["let a;"],
			},
		});
		assert.ok(first);
		assert.ok(second);

		await expect(first()).resolves.toBeUndefined();
		await expect(second()).resolves.toBeUndefined();
	});

	it("rejects cross-file suggestion mismatches through the named test callback", async () => {
		const registerTest = vi.fn<TesterSetupIt>();
		createTestSetups({
			it: registerTest,
			report: {
				filePath: "file.ts",
				message: "",
				range: { begin: 0, end: 1 },
				suggestions: [{ files: { "unexpected.ts": [] }, id: "suggestion" }],
			},
			testCases: {
				invalid: [
					{
						code: "abc",
						name: "cross-file target mismatch",
						snapshot: "abc\n~\n",
						suggestions: [
							{
								files: { "expected.ts": [{ original: "abc", updated: "abc" }] },
								id: "suggestion",
							},
						],
					},
				],
				valid: [],
			},
		});

		expect(registerTest).toHaveBeenCalledExactlyOnceWith(
			"cross-file target mismatch",
			expect.any(Function),
		);
		const registeredTest = registerTest.mock.calls[0];
		assert.ok(registeredTest);
		await expect(registeredTest[1]()).rejects.toThrow(
			"Reported suggestion target paths must exactly match expected target paths.",
		);
	});

	it.each([false, true])(
		"roots virtual files at / with defaults: %s",
		async (withDefaults) => {
			const getLanguageReports = vi.fn(
				(about: FileAboutData, host: LinterHost) => {
					expect(host.getCurrentDirectory()).toBe("/");
					expect(about.filePathAbsolute).toBe("/src/file.ts");
					expect(host.readFileSync("/src/file.ts")).toBe("abc");
					expect(host.readFileSync("/dictionary.json")).toBe("case");
					expect(host.readFileSync("/default.json")).toBe(
						withDefaults ? "default" : undefined,
					);
					return [];
				},
			);
			await expect(
				createTestSetup({
					getLanguageReports,
					testCases: {
						invalid: [],
						valid: [
							{
								code: "abc",
								fileName: "src/file.ts",
								files: { "dictionary.json": "case" },
							},
						],
					},
					testerOptions: {
						...(withDefaults && {
							defaults: {
								files: {
									"default.json": "default",
									"dictionary.json": "default",
								},
							},
						}),
					},
				})(),
			).resolves.toBeUndefined();
			expect(getLanguageReports).toHaveBeenCalledOnce();
		},
	);

	it("accepts an output array that lists the output of each fix pass", async () => {
		await expect(
			createTestSetup({
				reportsBySourceText: {
					aa: {
						fix: { range: { begin: 0, end: 1 }, text: "b" },
						message: "",
						range: { begin: 0, end: 1 },
					},
					ba: {
						fix: { range: { begin: 1, end: 2 }, text: "b" },
						message: "",
						range: { begin: 1, end: 2 },
					},
				},
				testCases: {
					invalid: [{ code: "aa", output: ["ba", "bb"], snapshot: "aa\n~\n" }],
					valid: [],
				},
			})(),
		).resolves.toBeUndefined();
	});

	it("fails a string output when fixing takes more than one pass", async () => {
		await expect(
			createTestSetup({
				reportsBySourceText: {
					aa: {
						fix: { range: { begin: 0, end: 1 }, text: "b" },
						message: "",
						range: { begin: 0, end: 1 },
					},
					ba: {
						fix: { range: { begin: 1, end: 2 }, text: "b" },
						message: "",
						range: { begin: 1, end: 2 },
					},
				},
				testCases: {
					invalid: [{ code: "aa", output: "bb", snapshot: "aa\n~\n" }],
					valid: [],
				},
			})(),
		).rejects.toThrow("Expected one fix pass, but fixing took 2.");
	});

	it("stops fixing when a fix pass leaves the code unchanged", async () => {
		await expect(
			createTestSetup({
				reportsBySourceText: {
					a: {
						fix: { range: { begin: 0, end: 1 }, text: "a" },
						message: "",
						range: { begin: 0, end: 1 },
					},
				},
				testCases: {
					invalid: [{ code: "a", output: "a", snapshot: "a\n~\n" }],
					valid: [],
				},
			})(),
		).resolves.toBeUndefined();
	});

	it("stops fixing after the maximum number of fix passes", async () => {
		await expect(
			createTestSetup({
				reportsBySourceText: {
					a: {
						fix: { range: { begin: 0, end: 1 }, text: "b" },
						message: "",
						range: { begin: 0, end: 1 },
					},
					b: {
						fix: { range: { begin: 0, end: 1 }, text: "a" },
						message: "",
						range: { begin: 0, end: 1 },
					},
				},
				testCases: {
					invalid: [{ code: "a", output: "b", snapshot: "a\n~\n" }],
					valid: [],
				},
			})(),
		).rejects.toThrow("Expected one fix pass, but fixing took 10.");
	});

	it("applies absolute suggestion targets using relative expectations", async () => {
		await expect(
			createTestSetup({
				report: {
					message: "",
					range: { begin: 0, end: 1 },
					suggestions: [
						{
							files: {
								"/dictionary.json": [
									{ range: { begin: 0, end: 4 }, text: "next" },
								],
							},
							id: "dictionary",
						},
					],
				},
				testCases: {
					invalid: [
						{
							code: "abc",
							fileName: "src/file.ts",
							files: { "dictionary.json": "case" },
							snapshot: "abc\n~\n",
							suggestions: [
								{
									files: {
										"dictionary.json": [{ original: "case", updated: "next" }],
									},
									id: "dictionary",
								},
							],
						},
					],
					valid: [],
				},
			})(),
		).resolves.toBeUndefined();
	});
});

interface TestSetupOptions {
	assertNoLanguageReports?: boolean;
	getLanguageReports?: (
		about: FileAboutData,
		host: LinterHost,
	) => LanguageReports;
	it?: TesterSetupIt;
	report?: RuleReport<"">;
	reportsBySourceText?: Record<string, RuleReport<"">>;
	testCases?: TestCases<undefined>;
	testerOptions?: RuleTesterOptions;
}

function createTestSetup(options: TestSetupOptions): () => Promise<void> {
	const testSetup = createTestSetups(options)[0];
	assert.ok(testSetup);
	return testSetup;
}

function createTestSetups({
	assertNoLanguageReports,
	getLanguageReports,
	it: registerTest,
	report,
	reportsBySourceText,
	testCases = { invalid: [], valid: [""] },
	testerOptions,
}: TestSetupOptions): (() => Promise<void>)[] {
	const testSetups: (() => Promise<void>)[] = [];
	const collectTest: TesterSetupIt = (_description, setup): void => {
		testSetups.push(setup);
	};
	const runDescribe: TesterSetupDescribe = (_description, setup): void => {
		setup();
	};
	const language = createLanguage<{ text: string }>({
		about: { name: "Test" },
		createFileFactory: () => ({
			createFile: (about) => ({
				about,
				...(getLanguageReports && {
					getLanguageReports: (host: LinterHost) =>
						getLanguageReports(about, host),
				}),
				runFileVisitors(fileVisitors): void {
					for (const { services, visitors } of fileVisitors) {
						visitors.text?.(about.sourceText, services);
					}
				},
				services: {},
			}),
		}),
	});
	const rule = new RuleCreator({
		docs: () => "https://example.com",
		pluginId: "test",
		presets: [],
	}).createRule(language, {
		about: { description: "", id: "languageReports" },
		messages: { "": { primary: "", secondary: [], suggestions: [] } },
		setup: (context) => {
			if (report) {
				context.report(report);
			}
			return {
				visitors: {
					text(sourceText): void {
						const textReport = reportsBySourceText?.[sourceText];
						if (textReport) {
							context.report(textReport);
						}
					},
				},
			};
		},
	});

	new RuleTester({
		...testerOptions,
		...(assertNoLanguageReports === undefined
			? {}
			: { assertNoLanguageReports }),
		describe: runDescribe,
		it: registerTest ?? collectTest,
		only: collectTest,
		skip: collectTest,
	}).describe(rule, testCases);

	return testSetups;
}

function getFirstStackFrame(error: Error): string | undefined {
	return error.stack?.split("\n").find((line) => line.startsWith("    at "));
}

function getThrownError(callback: () => unknown): unknown {
	try {
		callback();
	} catch (error) {
		return error;
	}

	return undefined;
}
