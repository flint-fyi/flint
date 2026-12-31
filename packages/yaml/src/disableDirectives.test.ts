import { afterAll, describe, expect, it, vi } from "vitest";
import { parse } from "yaml-unist-parser";

import {
	applyChangesToText,
	createVFSLinterHost,
	LintSession,
} from "@flint.fyi/core";

import emptyDocuments from "./rules/emptyDocuments.ts";
import emptyMappingValues from "./rules/emptyMappingValues.ts";
import fileExtensions from "./rules/fileExtensions.ts";
import stringMappingKeys from "./rules/stringMappingKeys.ts";

vi.hoisted(() => {
	vi.resetModules();
});

vi.mock("yaml-unist-parser", async (importOriginal) => {
	const original = await importOriginal<{ parse: typeof parse }>();
	return { ...original, parse: vi.fn(original.parse) };
});

async function lint(sourceText: string, filePath = "/project/file.yaml") {
	const host = createVFSLinterHost({ caseSensitive: true, cwd: "/project" });
	host.vfsUpsertFile(filePath, sourceText);
	using session = await LintSession.create(
		{
			filePath: "/project/flint.config.ts",
			use: [
				{
					files: ["*.yaml", "*.yml"],
					rules: [
						emptyDocuments,
						emptyMappingValues,
						fileExtensions,
						stringMappingKeys,
					],
				},
			],
		},
		host,
	);
	const results = await session.lintFiles([filePath], {
		includeDisableDirectives: true,
	});
	const result = results.get(filePath);
	expect.assert(result);
	return result;
}

describe("YAML disable directives", () => {
	afterAll(() => {
		vi.resetModules();
	});

	it.each([
		[
			"first: 1 # flint-disable-next-line yaml/stringMappingKeys\ntrue:\n",
			1,
			true,
		],
		["---\n# flint-disable-file yaml/stringMappingKeys\ntrue:\n", 2, true],
		[
			"# flint-disable-next-line yaml/emptyMappingValues\nfirst:\nsecond:\n",
			2,
			false,
		],
		[
			"# flint-disable-lines-begin yaml/emptyMappingValues\nfirst:\n# flint-disable-lines-end yaml/emptyMappingValues\nsecond:\n",
			3,
			false,
		],
		["# flint-disable-next-line yaml/*\nfirst:\nsecond:\n", 2, true],
		[
			"# note\rmore\n# flint-disable-next-line yaml/stringMappingKeys\ntrue:\n",
			3,
			true,
		],
		["# note\rmore\nfirst:", 2, true],
	])(
		"keeps existing suppressions effective in %j",
		async (sourceText, line, canDisableFile) => {
			const ruleId = "yaml/emptyMappingValues";
			const original = await lint(sourceText);
			expect(original.reports).toMatchObject([
				{ about: { id: ruleId }, range: { begin: { line } } },
			]);

			const changes = original.reports[0]?.disableDirectives;
			expect.assert(changes);
			const { file, nextLine } = changes;
			expect.assert(nextLine);
			expect(!!file).toBe(canDisableFile);

			for (const change of file ? [file, nextLine] : [nextLine]) {
				const updated = await lint(applyChangesToText([[change]], sourceText));
				expect(updated).toMatchObject({
					languageReports: [],
					reports: [],
				});
			}
		},
	);

	it.each([
		"key: value\n",
		"---\n# flint-disable-file yaml/emptyMappingValues\nkey:\n",
		"key: value #flint-disable-next-line yaml/emptyMappingValues\nother:\n",
		"# flint-disable-next-line yaml/emptyMappingValues\nkey: value\n",
	])(
		"skips suppressed reports and directive reports in %j",
		async (sourceText) => {
			const { reports } = await lint(sourceText);
			expect(reports.some((report) => report.disableDirectives)).toBe(false);
		},
	);

	it("parses once and shares file edits across reports for the same rule", async () => {
		const sourceText = "a:\nb:\ntrue:\n";
		vi.mocked(parse).mockClear();
		const { reports } = await lint(sourceText);
		expect(parse).toHaveBeenCalledExactlyOnceWith(sourceText);
		expect(reports).toHaveLength(4);
		const valueReports = reports.filter(
			(report) => report.about.id === "yaml/emptyMappingValues",
		);
		expect(valueReports).toHaveLength(3);
		for (const report of reports) {
			const changes = report.disableDirectives;
			expect.assert(changes);
			expect(changes.file?.text).toBe(
				`# flint-disable-file ${report.about.id}\n`,
			);
			expect(changes.nextLine?.text).toBe(
				`# flint-disable-next-line ${report.about.id}\n`,
			);
		}
		expect(valueReports[0]?.disableDirectives?.file).toBe(
			valueReports[1]?.disableDirectives?.file,
		);
		expect(structuredClone(reports)).toEqual(reports);
	});

	it("uses the reported line even for file extensions", async () => {
		const filePath = "/project/file.yml";
		const sourceText = "1: value\n";
		const { reports } = await lint(sourceText, filePath);
		const [extension, key] = reports;
		expect.assert(extension?.disableDirectives);
		expect.assert(key?.disableDirectives);
		expect(extension.range).toEqual(key.range);
		expect(extension.disableDirectives.nextLine).toEqual({
			range: { begin: 0, end: 0 },
			text: "# flint-disable-next-line yaml/fileExtensions\n",
		});

		for (const [change, remainingRuleId] of [
			[extension.disableDirectives.file, "yaml/stringMappingKeys"],
			[key.disableDirectives.nextLine, "yaml/fileExtensions"],
		] as const) {
			expect.assert(change);
			const changed = applyChangesToText([[change]], sourceText);
			expect((await lint(changed, filePath)).reports).toMatchObject([
				{ about: { id: remainingRuleId } },
			]);
		}
	});

	it.each([
		["/project/file.yml", "\n  a: 1\n", "yaml/fileExtensions"],
		["/project/file.yaml", "---\n", "yaml/emptyDocuments"],
		["/project/file.yaml", "|\ntext\n---\n", "yaml/emptyDocuments"],
		["/project/file.yaml", "a: 1\n...\n---\n", "yaml/emptyDocuments"],
		["/project/file.yaml", "foo\n\n---\n", "yaml/emptyDocuments"],
		["/project/file.yaml", "foo\n# comment\n---\n", "yaml/emptyDocuments"],
		[
			"/project/file.yaml",
			"# flint-disable-next-line yaml/emptyMappingValues\na:\n# comment\n---\n",
			"yaml/emptyDocuments",
		],
	])(
		"only offers a file edit for the report in %s with %j",
		async (filePath, sourceText, ruleId) => {
			const { reports } = await lint(sourceText, filePath);
			expect(reports).toMatchObject([{ about: { id: ruleId } }]);
			const changes = reports[0]?.disableDirectives;
			expect.assert(changes?.file);
			expect(changes).not.toHaveProperty("nextLine");
			const changed = applyChangesToText([[changes.file]], sourceText);
			expect((await lint(changed, filePath)).reports).toEqual([]);
		},
	);

	it("can disable the second of two adjacent empty documents independently", async () => {
		const sourceText = "---\n---\n";
		const { reports } = await lint(sourceText);
		const change = reports[1]?.disableDirectives?.nextLine;
		expect.assert(change);
		const updated = await lint(applyChangesToText([[change]], sourceText));
		expect(updated.reports).toMatchObject([
			{ about: { id: "yaml/emptyDocuments" }, range: { begin: { line: 0 } } },
		]);
	});

	it.each(["a: 1\n---\n", "|\n  text\n---\n"])(
		"can disable an empty document immediately after content in %j",
		async (sourceText) => {
			const { reports } = await lint(sourceText);
			const change = reports[0]?.disableDirectives?.nextLine;
			expect.assert(change);
			expect(
				(await lint(applyChangesToText([[change]], sourceText))).reports,
			).toEqual([]);
		},
	);
});
