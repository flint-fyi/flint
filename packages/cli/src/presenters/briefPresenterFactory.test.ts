import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import ansiSerializer from "vitest-ansi-serializer";

import type { FileReport } from "@flint.fyi/core";

import { briefPresenterFactory } from "./briefPresenterFactory.ts";
import { presentSummary } from "./shared/summary.ts";
import type {
	Presenter,
	PresenterSummarizeContext,
	PresenterVirtualFile,
} from "./types.ts";

expect.addSnapshotSerializer(ansiSerializer);

vi.mock("./shared/summary.ts", () => ({
	presentSummary: vi.fn().mockImplementation(function* () {
		yield "::summary::\n";
	}),
}));

function createReport(
	overrides: Partial<FileReport> & Pick<FileReport, "about" | "range">,
): FileReport {
	return {
		message: {
			primary: "Something went wrong.",
			secondary: [],
			suggestions: [],
		},
		...overrides,
	};
}

function initializePresenter(): Presenter {
	return briefPresenterFactory.initialize({
		configFileName: "flint.config.ts",
		ignoreCache: false,
		runMode: "single-run",
	});
}

async function renderFile(
	presenter: Presenter,
	file: PresenterVirtualFile,
	reports: FileReport[],
): Promise<string> {
	const lines = await Array.fromAsync(
		presenter.renderFile({ file, languageReports: [], reports }),
	);

	return lines.join("");
}

const file: PresenterVirtualFile = {
	filePath: "src/example.ts",
	text: "const x = 1;\n",
};

describe("briefPresenterFactory", () => {
	beforeEach(() => {
		vi.stubEnv("FORCE_COLOR", "1");
		vi.stubEnv("NO_COLOR", undefined);
		vi.stubEnv("NODE_DISABLE_COLORS", undefined);
	});

	afterEach(() => {
		vi.unstubAllEnvs();
	});

	it("renders an OSC 8 hyperlink when report.about.url is present", async () => {
		const presenter = initializePresenter();
		const output = await renderFile(presenter, file, [
			createReport({
				about: {
					id: "ts/debuggerStatements",
					url: "https://flint.fyi/rules/ts/debuggerstatements/",
				},
				message: {
					primary: "Debugger statements should not be used in production code.",
					secondary: [],
					suggestions: [],
				},
				range: {
					begin: { column: 1, line: 1, raw: 10 },
					end: { column: 9, line: 1, raw: 18 },
				},
			}),
		]);

		expect(output).toMatchInlineSnapshot(`
			"
			<underline>src/example.ts</underline>
			<grey>  2:2</fg>  Debugger statements should not be used in production code.  <yellow><link url=https://flint.fyi/rules/ts/debuggerstatements/>ts/debuggerStatements</link></fg>
			"
		`);
	});

	it("renders the plain rule id when report.about.url is absent", async () => {
		const presenter = initializePresenter();
		const output = await renderFile(presenter, file, [
			createReport({
				about: { id: "commentDirectiveUnused" },
				message: {
					primary: "Unused comment directive.",
					secondary: [],
					suggestions: [],
				},
				range: {
					begin: { column: 0, line: 0, raw: 0 },
					end: { column: 5, line: 0, raw: 5 },
				},
			}),
		]);

		expect(output).toMatchInlineSnapshot(`
			"
			<underline>src/example.ts</underline>
			<grey>  1:1</fg>  Unused comment directive.  <yellow>commentDirectiveUnused</fg>
			"
		`);
	});

	it("sorts reports, aligns columns cleanly across mixed URLs, and leaves no trailing whitespace", async () => {
		const presenter = initializePresenter();
		const output = await renderFile(presenter, file, [
			createReport({
				about: {
					id: "ts/shortRule",
					url: "https://flint.fyi/r/a",
				},
				message: {
					primary: "Short message.",
					secondary: [],
					suggestions: [],
				},
				range: {
					begin: { column: 8, line: 11, raw: 120 },
					end: { column: 12, line: 11, raw: 124 },
				},
			}),
			createReport({
				about: { id: "commentDirectiveUnused" },
				message: {
					primary: "First line report.",
					secondary: [],
					suggestions: [],
				},
				range: {
					begin: { column: 0, line: 0, raw: 0 },
					end: { column: 4, line: 0, raw: 4 },
				},
			}),
			createReport({
				about: {
					id: "ts/veryLongRuleNameForAlignmentCheck",
					url: "https://flint.fyi/rules/ts/very-long-rule-name-for-alignment-check-with-extra-query?param=123456",
				},
				message: {
					primary: "Same line earlier column.",
					secondary: [],
					suggestions: [],
				},
				range: {
					begin: { column: 2, line: 11, raw: 114 },
					end: { column: 6, line: 11, raw: 118 },
				},
			}),
		]);

		expect(output).toMatchInlineSnapshot(`
			"
			<underline>src/example.ts</underline>
			<grey>  1:1</fg>   First line report.         <yellow>commentDirectiveUnused</fg>
			<grey>  12:3</fg>  Same line earlier column.  <yellow><link url=https://flint.fyi/rules/ts/very-long-rule-name-for-alignment-check-with-extra-query?param=123456>ts/veryLongRuleNameForAlignmentCheck</link></fg>
			<grey>  12:9</fg>  Short message.             <yellow><link url=https://flint.fyi/r/a>ts/shortRule</link></fg>
			"
		`);
		expect(output.split("\n").every((line) => line === line.trimEnd())).toBe(
			true,
		);
	});

	it("interpolates report data into primary messages", async () => {
		const presenter = initializePresenter();
		const output = await renderFile(presenter, file, [
			createReport({
				about: {
					id: "spelling/cspell",
					url: "https://flint.fyi/rules/spelling/cspell/",
				},
				data: { word: "functon" },
				message: {
					primary: 'Forbidden or unknown word: "{{ word }}".',
					secondary: [],
					suggestions: [],
				},
				range: {
					begin: { column: 3, line: 2, raw: 20 },
					end: { column: 10, line: 2, raw: 27 },
				},
			}),
		]);

		expect(output).toMatchInlineSnapshot(`
			"
			<underline>src/example.ts</underline>
			<grey>  3:4</fg>  Forbidden or unknown word: "functon".  <yellow><link url=https://flint.fyi/rules/spelling/cspell/>spelling/cspell</link></fg>
			"
		`);
	});

	it("renders language reports alongside rule reports by position", async () => {
		const presenter = initializePresenter();
		const lines = await Array.fromAsync(
			presenter.renderFile({
				file: {
					filePath: "src/example.ts",
					text: "const x = 1;\nlet y: string = 2;\n",
				},
				languageReports: [
					{
						code: "TS2322",
						kind: "semantic",
						range: { begin: 17, end: 18 },
						source: "typescript",
						text: "Type 'number' is not assignable to type 'string'.",
					},
					{
						kind: "semantic",
						source: "typescript",
						text: "Cannot find tsconfig.",
					},
				],
				reports: [
					createReport({
						about: { id: "rule-a" },
						message: { primary: "First.", secondary: [], suggestions: [] },
						range: {
							begin: { column: 6, line: 0, raw: 6 },
							end: { column: 7, line: 0, raw: 7 },
						},
					}),
				],
			}),
		);

		expect(lines.join("")).toMatchInlineSnapshot(`
			"
			<underline>src/example.ts</underline>
			<grey></fg>       Cannot find tsconfig.                              <yellow>typescript</fg>
			<grey>  1:7</fg>  First.                                             <yellow>rule-a</fg>
			<grey>  2:5</fg>  Type 'number' is not assignable to type 'string'.  <yellow>TS2322</fg>
			"
		`);
	});

	it("summarizes counts including fixable reports", async () => {
		const presenter = initializePresenter();
		const fileReports = [
			createReport({
				about: {
					id: "rule-a",
					url: "https://flint.fyi/rules/rule-a/",
				},
				fix: [
					{
						range: { begin: 0, end: 1 },
						text: "a",
					},
				],
				message: { primary: "First.", secondary: [], suggestions: [] },
				range: {
					begin: { column: 0, line: 0, raw: 0 },
					end: { column: 1, line: 0, raw: 1 },
				},
			}),
			createReport({
				about: { id: "rule-b" },
				message: { primary: "Second.", secondary: [], suggestions: [] },
				range: {
					begin: { column: 0, line: 2, raw: 20 },
					end: { column: 1, line: 2, raw: 21 },
				},
			}),
		];
		await renderFile(presenter, file, fileReports);

		const summaryContext: PresenterSummarizeContext = {
			duration: 1234,
			formattingResults: undefined,
			lintResults: {
				allFilePaths: new Set(["src/example.ts"]),
				// @ts-expect-error -- mock result
				allFileResults: new Map([["src/example.ts", fileReports]]),
				ruleCount: 2,
			},
		};

		const summaryLines = await Array.fromAsync(
			presenter.summarize(summaryContext),
		);

		expect(summaryLines.join("")).toEqual("::summary::\n");
		expect(presentSummary).toHaveBeenCalledWith(
			{ all: 2, files: 1, fixable: 1 },
			summaryContext,
		);
	});
});
