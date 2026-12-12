import assert from "node:assert/strict";
import { isDeepStrictEqual } from "node:util";

import { CachedFactory } from "cached-factory";
import { resolve } from "pathe";

import {
	createEphemeralLinterHost,
	createVFSLinterHost,
	maximumFixIterations,
	parseOptions,
	withRepositoryRoot,
	type AnyLanguage,
	type AnyLanguageFileFactory,
	type AnyOptionalSchema,
	type AnyRule,
	type FileReport,
	type InferredInputObject,
	type LanguageReportKind,
	type LanguageReports,
	type RuleAbout,
	type VFSLinterHost,
} from "@flint.fyi/core";
import {
	createDiskBackedLinterHost,
	isFileSystemCaseSensitive,
} from "@flint.fyi/core/node";
import { normalizePath } from "@flint.fyi/utils";

import { createOutput } from "./createOutput.ts";
import { createReportSnapshot } from "./createReportSnapshot.ts";
import {
	normalizeTestCase,
	type TestCaseNormalized,
} from "./normalizeTestCase.ts";
import { resolveReportedSuggestions } from "./resolveReportedSuggestions.ts";
import {
	runTestCaseRule,
	type TestCaseRuleConfiguration,
} from "./runTestCaseRule.ts";
import type { InvalidTestCase, ValidTestCase } from "./types.ts";

export interface RuleTesterDefaults {
	fileName?: string;
	files?: Record<string, string>;
}

export interface RuleTesterOptions {
	assertNoLanguageReports?: boolean;
	defaults?: RuleTesterDefaults;
	describe?: TesterSetupDescribe;
	diskBackedFSRoot?: string;
	it?: TesterSetupIt;
	only?: TesterSetupIt;
	scope?: Record<string, unknown>;
	skip?: TesterSetupIt;
}

export interface TestCases<Options extends object | undefined> {
	invalid: InvalidTestCase<Options>[];
	valid: ValidTestCase<Options>[];
}

export type TesterSetupDescribe = (
	description: string,
	setup: () => void,
) => void;

export type TesterSetupIt = (
	description: string,
	setup: () => Promise<void>,
) => void;

type TestCaseUniqueProperties = Pick<
	TestCaseNormalized,
	"code" | "fileName" | "files" | "options"
>;

export class RuleTester {
	#fileFactories: CachedFactory<AnyLanguage, AnyLanguageFileFactory>;
	#linterHost: VFSLinterHost;
	#testerOptions: Required<Omit<RuleTesterOptions, "diskBackedFSRoot">>;

	constructor({
		assertNoLanguageReports = true,
		defaults = {},
		describe,
		diskBackedFSRoot,
		it,
		only,
		scope = globalThis,
		skip,
	}: RuleTesterOptions = {}) {
		let host: VFSLinterHost;
		if (diskBackedFSRoot === undefined) {
			host = createVFSLinterHost({
				caseSensitive: isFileSystemCaseSensitive(),
				cwd: "/",
			});
		} else {
			const cwd = resolve(
				process.cwd(),
				diskBackedFSRoot,
				"_flint-rule-tester-virtual",
			);
			host = createVFSLinterHost({
				baseHost: createEphemeralLinterHost(
					withRepositoryRoot(createDiskBackedLinterHost(cwd), cwd),
				),
			});
		}

		const { files: defaultFiles = {} } = defaults;
		if (Object.keys(defaultFiles).length) {
			for (const [name, content] of Object.entries(defaultFiles)) {
				const filePath = resolve(host.getCurrentDirectory(), name);
				host.vfsUpsertFile(filePath, content);
			}
			// Keep per-test-case files from overwriting the defaults.
			host = createVFSLinterHost({ baseHost: host });
		}
		this.#linterHost = host;
		this.#fileFactories = new CachedFactory((language: AnyLanguage) =>
			language.createFileFactory(this.#linterHost),
		);

		it = defaultTo(it, scope, "it");

		if (!skip && "skip" in it && typeof it.skip === "function") {
			skip = it.skip as TesterSetupIt;
		}
		if (!only && "only" in it && typeof it.only === "function") {
			only = it.only as TesterSetupIt;
		}
		if (!skip) {
			throw new TypeError("RuleTester needs a `skip` function");
		}
		if (!only) {
			throw new TypeError("RuleTester needs a `only` function");
		}

		this.#testerOptions = {
			assertNoLanguageReports,
			defaults,
			describe: defaultTo(describe, scope, "describe"),
			it,
			only,
			scope,
			skip,
		};
	}

	describe<OptionsSchema extends AnyOptionalSchema | undefined>(
		rule: AnyRule<RuleAbout, OptionsSchema>,
		{ invalid, valid }: TestCases<InferredInputObject<OptionsSchema>>,
	): void {
		const callSite = new Error("RuleTester call site").stack?.split("\n", 3)[2];

		this.#testerOptions.describe(rule.about.id, () => {
			this.#testerOptions.describe("invalid", () => {
				const seenTestCases: TestCaseUniqueProperties[] = [];
				for (const testCase of invalid) {
					this.#itInvalidCase(rule, testCase, seenTestCases, callSite);
				}
			});

			this.#testerOptions.describe("valid", () => {
				const seenTestCases: TestCaseUniqueProperties[] = [];
				for (const testCase of valid) {
					this.#itValidCase(rule, testCase, seenTestCases, callSite);
				}
			});
		});
	}

	#assertTextHasNoLanguageReports(
		rule: AnyRule,
		fileName: string,
		sourceText: string,
		description: string,
		kind?: LanguageReportKind,
	): void {
		if (!this.#testerOptions.assertNoLanguageReports) {
			return;
		}

		const filePathAbsolute = normalizePath(
			resolve(this.#linterHost.getCurrentDirectory(), fileName),
		);
		this.#linterHost.vfsUpsertFile(filePathAbsolute, sourceText);
		using file = this.#fileFactories.get(rule.language).createFile({
			filePath: fileName,
			filePathAbsolute,
			sourceText,
		});
		const languageReports = file.getLanguageReports?.(this.#linterHost) ?? [];
		assertNoLanguageReports(
			kind
				? languageReports.filter(
						(languageReport) => languageReport.kind === kind,
					)
				: languageReports,
			description,
		);
	}

	async #createOutputs<OptionsSchema extends AnyOptionalSchema | undefined>(
		configuration: Required<TestCaseRuleConfiguration<OptionsSchema>>,
		testCaseNormalized: InvalidTestCase & TestCaseNormalized,
		reports: FileReport[],
	): Promise<string[]> {
		const outputs: string[] = [];
		let code = testCaseNormalized.code;
		let output = createOutput(reports, testCaseNormalized);

		while (output !== undefined) {
			outputs.push(output);

			if (output === code || outputs.length >= maximumFixIterations) {
				break;
			}

			code = output;
			const testCasePass = { ...testCaseNormalized, code };
			// flint-disable-next-line performance/loopAwaits
			const pass = await runTestCaseRule(
				this.#fileFactories,
				this.#linterHost,
				configuration,
				testCasePass,
			);
			output = createOutput(pass.reports, testCasePass);
		}

		return outputs;
	}

	#itInvalidCase<OptionsSchema extends AnyOptionalSchema | undefined>(
		rule: AnyRule<RuleAbout, OptionsSchema>,
		testCase: InvalidTestCase<InferredInputObject<OptionsSchema>>,
		seenTestCases: TestCaseUniqueProperties[],
		callSite: string | undefined,
	) {
		const testCaseNormalized = normalizeTestCase(
			testCase,
			this.#testerOptions.defaults.fileName,
		);

		this.#itTestCase(testCaseNormalized, seenTestCases, callSite, async () => {
			const options = parseOptions(rule.options, testCase.options);
			const { languageReports, reports } = await runTestCaseRule(
				this.#fileFactories,
				this.#linterHost,
				{ options, rule },
				testCaseNormalized,
				{
					collectLanguageReports: this.#testerOptions.assertNoLanguageReports,
				},
			);
			assertNoLanguageReports(languageReports);
			const actualSnapshot = createReportSnapshot(testCase.code, reports);

			assert.equal(actualSnapshot, testCase.snapshot);

			const actualOutputs = await this.#createOutputs(
				{ options, rule },
				testCaseNormalized,
				reports,
			);

			if (typeof testCase.output === "string" && actualOutputs.length > 1) {
				assert.fail(
					`Expected one fix pass, but fixing took ${actualOutputs.length.toString()}. List the output of each pass in an \`output\` array:\n${JSON.stringify(actualOutputs, null, 2)}`,
				);
			}

			assert.deepStrictEqual(
				actualOutputs,
				typeof testCase.output === "string"
					? [testCase.output]
					: (testCase.output ?? []),
				"Expected `output` property to equal:",
			);

			const actualSuggestions = resolveReportedSuggestions(
				reports,
				testCaseNormalized,
				this.#linterHost.getCurrentDirectory(),
			);
			assert.deepStrictEqual(actualSuggestions, testCase.suggestions);

			for (const [index, actualOutput] of actualOutputs.entries()) {
				this.#assertTextHasNoLanguageReports(
					rule,
					testCaseNormalized.fileName,
					actualOutput,
					actualOutputs.length === 1
						? "the fixed `output`"
						: `pass ${(index + 1).toString()} of the fixed \`output\``,
				);
			}

			for (const suggestion of actualSuggestions ?? []) {
				if ("updated" in suggestion) {
					this.#assertTextHasNoLanguageReports(
						rule,
						testCaseNormalized.fileName,
						suggestion.updated,
						`the "${suggestion.id}" suggestion`,
						"syntax",
					);
				}
			}
		});
	}

	#itTestCase(
		testCase: TestCaseNormalized,
		seenTestCases: TestCaseUniqueProperties[],
		callSite: string | undefined,
		setup: () => Promise<void>,
	) {
		let test = testCase.only
			? this.#testerOptions.only
			: this.#testerOptions.it;

		if (testCase.skip) {
			test =
				"skip" in test && typeof test.skip === "function"
					? (test.skip as TesterSetupIt)
					: this.#testerOptions.skip;
		}

		test(
			testCase.name ??
				("files" in testCase
					? JSON.stringify(
							{ [testCase.fileName]: testCase.code, ...testCase.files },
							null,
							2,
						)
					: testCase.code),
			() => {
				try {
					assertNoDuplicateTestCase(testCase, seenTestCases);
					if (testCase.files != null) {
						assert.notEqual(
							Object.keys(testCase.files).length,
							0,
							`'files' must have at least one file`,
						);
					}
				} catch (error) {
					throw prependCallSite(error, callSite);
				}

				return setup().catch((error: unknown) => {
					throw prependCallSite(error, callSite);
				});
			},
		);
	}

	#itValidCase<OptionsSchema extends AnyOptionalSchema | undefined>(
		rule: AnyRule<RuleAbout, OptionsSchema>,
		testCaseRaw: ValidTestCase<InferredInputObject<OptionsSchema>>,
		seenTestCases: TestCaseUniqueProperties[],
		callSite: string | undefined,
	) {
		const testCase =
			typeof testCaseRaw === "string" ? { code: testCaseRaw } : testCaseRaw;
		const testCaseNormalized = normalizeTestCase(
			testCase,
			this.#testerOptions.defaults.fileName,
		);

		this.#itTestCase(testCaseNormalized, seenTestCases, callSite, async () => {
			const { languageReports, reports } = await runTestCaseRule(
				this.#fileFactories,
				this.#linterHost,
				{ options: parseOptions(rule.options, testCase.options), rule },
				testCaseNormalized,
				{
					collectLanguageReports: this.#testerOptions.assertNoLanguageReports,
				},
			);
			assertNoLanguageReports(languageReports);

			if (reports.length) {
				assert.deepStrictEqual(
					createReportSnapshot(testCaseNormalized.code, reports),
					testCaseNormalized.code,
				);
			}
		});
	}
}

function assertNoDuplicateTestCase(
	testCase: TestCaseNormalized,
	seenTestCases: TestCaseUniqueProperties[],
): void {
	const duplicateProperties = {
		code: testCase.code,
		fileName: testCase.fileName,
		files: testCase.files,
		options: testCase.options,
	} satisfies TestCaseUniqueProperties;

	if (
		seenTestCases.some((seenTestCase) =>
			isDeepStrictEqual(seenTestCase, duplicateProperties),
		)
	) {
		assert.fail(
			"Expected no duplicate test cases, but an earlier test case has the same code, fileName, files, and options.",
		);
	}

	seenTestCases.push(duplicateProperties);
}

function assertNoLanguageReports(
	languageReports: LanguageReports,
	description?: string,
): void {
	// TODO (#2842): Surface each report's structured source
	if (languageReports.length) {
		assert.fail(
			[
				`Expected no language reports${description ? ` in ${description}` : ""}, but found ${languageReports.length}:`,
				...languageReports.map((languageReport) => languageReport.text),
			].join("\n\n"),
		);
	}
}

function defaultTo<TesterSetup extends TesterSetupDescribe | TesterSetupIt>(
	provided: TesterSetup | undefined,
	scope: Record<string, unknown>,
	scopeKey: string,
): TesterSetup {
	if (provided) {
		return provided;
	}

	if (scopeKey in scope && typeof scope[scopeKey] === "function") {
		return scope[scopeKey] as TesterSetup;
	}

	throw new Error(`No ${scopeKey} function found`);
}

function prependCallSite(
	error: unknown,
	callSite: string | undefined,
): unknown {
	if (!(error instanceof Error) || !error.stack || !callSite) {
		return error;
	}

	const framesStart = error.stack.search(/\n {4}at /);
	error.stack =
		framesStart === -1
			? `${error.stack}\n${callSite}`
			: `${error.stack.slice(0, framesStart)}\n${callSite}${error.stack.slice(framesStart)}`;

	return error;
}
