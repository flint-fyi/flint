import { resolve } from "pathe";
import { describe, expect, it, vi } from "vitest";

import { pathKey } from "@flint.fyi/utils";

import { createVFSLinterHost } from "../host/createVFSLinterHost.ts";
import { createLanguage } from "../languages/createLanguage.ts";
import type { FileReport } from "../types/reports.ts";
import { finalizeFileResults } from "./finalizeFileResults.ts";

describe(finalizeFileResults, () => {
	it.each([true, false])(
		"roots dependencies at host cwd with caseSensitive=%s",
		(caseSensitive) => {
			const cwd = resolve("HostProject");
			const host = createVFSLinterHost({ caseSensitive, cwd });
			const absoluteDependency = resolve("Shared", "types.ts");
			const language = createLanguage({
				about: { name: "test" },
				createFileFactory: () => ({
					createFile: (about) => ({
						about,
						getFileCacheImpacts: () => ({
							dependencies: [
								"tsconfig.json",
								"src/../src/Dependency.ts",
								"src/Dependency.ts",
								absoluteDependency,
							],
							isGlobalDependency: false,
						}),
						runFileVisitors: vi.fn(),
						services: {},
					}),
				}),
			});
			using file = language.createFileFactory(host).createFile({
				filePath: "src/index.ts",
				filePathAbsolute: resolve(cwd, "src/index.ts"),
				sourceText: "",
			});

			expect(cwd).not.toBe(process.cwd());
			expect(
				finalizeFileResults(
					file.about.filePath,
					[{ file, language }],
					[],
					host,
					0,
				).dependencies,
			).toEqual(
				new Set(
					[
						resolve(cwd, "tsconfig.json"),
						resolve(cwd, "src/Dependency.ts"),
						absoluteDependency,
					].map((dependency) => pathKey(dependency, caseSensitive)),
				),
			);
		},
	);

	it("preserves directives from other languages and caches unavailable edits", () => {
		const { about, host, language } = createProject();
		using other = language.createFileFactory(host).createFile(about);
		using file = language.createFileFactory(host).createFile(about);
		const createFileChange = vi.fn(() => undefined);
		const createNextLineChange = vi.fn(() => undefined);
		file.prepareDisableDirectives = () => ({
			createFileChange,
			createNextLineChange,
		});
		other.prepareDisableDirectives = () => undefined;
		const start = { column: 0, line: 0, raw: 0 };
		other.directives = [
			{
				range: { begin: start, end: start },
				selections: ["test/first"],
				type: "disable-next-line",
			},
		];
		const { reports } = finalizeFileResults(
			about.filePath,
			[
				{ file: other, language },
				{ file, language },
			],
			[
				report("test/first", 1),
				report("test/first", 2),
				report("test/first", 2),
				report("test/second", 1),
				report("test/second", 1),
			],
			host,
			0,
			{ includeDisableDirectives: true },
		);

		expect(createFileChange).toHaveBeenCalledExactlyOnceWith("test/second");
		expect(createNextLineChange).toHaveBeenCalledExactlyOnceWith(
			2,
			"test/first",
		);
		expect(reports).toHaveLength(4);
		for (const result of reports) {
			expect(result).not.toHaveProperty("disableDirectives");
		}
	});

	it("only offers a line edit outside a range disabled by another language", () => {
		const { about, host, language } = createProject();
		about.sourceText = "#\na\n#\nb\n";
		using other = language.createFileFactory(host).createFile(about);
		using file = language.createFileFactory(host).createFile(about);
		const ruleId = "test/rule";
		other.directives = [
			{
				range: report(ruleId, 0).range,
				selections: [ruleId],
				type: "disable-lines-begin",
			},
			{
				range: report(ruleId, 2).range,
				selections: [ruleId],
				type: "disable-lines-end",
			},
		];
		const nextLine = { range: { begin: 6, end: 6 }, text: "# line\n" };
		file.prepareDisableDirectives = () => ({
			createFileChange: () => ({
				range: { begin: 0, end: 0 },
				text: "# file\n",
			}),
			createNextLineChange: () => nextLine,
		});

		const { reports } = finalizeFileResults(
			about.filePath,
			[
				{ file: other, language },
				{ file, language },
			],
			[report(ruleId, 1), report(ruleId, 3)],
			host,
			0,
			{ includeDisableDirectives: true },
		);
		expect(reports).toStrictEqual([
			{ ...report(ruleId, 3), disableDirectives: { nextLine } },
		]);
	});

	it("reuses edits for reports from the same rule on the same line", () => {
		const { about, host, language } = createProject();
		using file = language.createFileFactory(host).createFile(about);
		const fileEdit = { range: { begin: 0, end: 0 }, text: "# file\n" };
		const nextLine = { range: { begin: 0, end: 0 }, text: "# line\n" };
		const createFileChange = vi.fn(() => fileEdit);
		const createNextLineChange = vi.fn(() => nextLine);
		file.prepareDisableDirectives = vi.fn(() => ({
			createFileChange,
			createNextLineChange,
		}));
		const input = [report("test/rule", 0), report("test/rule", 0)];

		const { reports } = finalizeFileResults(
			about.filePath,
			[{ file, language }],
			input,
			host,
			0,
			{ includeDisableDirectives: true },
		);
		expect(file.prepareDisableDirectives).toHaveBeenCalledOnce();
		expect(createFileChange).toHaveBeenCalledExactlyOnceWith("test/rule");
		expect(createNextLineChange).toHaveBeenCalledExactlyOnceWith(
			0,
			"test/rule",
		);
		expect(reports.map((result) => result.disableDirectives)).toStrictEqual([
			{ file: fileEdit, nextLine },
			{ file: fileEdit, nextLine },
		]);
		for (const original of input) {
			expect(original).not.toHaveProperty("disableDirectives");
		}
	});

	it("skips preparation when all reports are suppressed", () => {
		const { about, host, language } = createProject();
		using file = language.createFileFactory(host).createFile(about);
		file.prepareDisableDirectives = vi.fn();
		file.directives = [
			{
				range: report("test/rule", 0).range,
				selections: ["test/rule"],
				type: "disable-file",
			},
		];
		const { reports } = finalizeFileResults(
			about.filePath,
			[{ file, language }],
			[report("test/rule", 1)],
			host,
			0,
			{ includeDisableDirectives: true },
		);
		expect(reports).toEqual([]);
		expect(file.prepareDisableDirectives).not.toHaveBeenCalled();
	});
});

function createProject() {
	const host = createVFSLinterHost({ caseSensitive: true, cwd: "/project" });
	const language = createLanguage({
		about: { name: "test" },
		createFileFactory: () => ({
			createFile: (about) => ({
				about,
				runFileVisitors: vi.fn(),
				services: {},
			}),
		}),
	});
	const about = {
		filePath: "file.txt",
		filePathAbsolute: "/project/file.txt",
		sourceText: "#\na\nb\n",
	};
	return { about, host, language };
}

function report(id: string, line: number): FileReport {
	const position = { column: 0, line, raw: line * 2 };
	return {
		about: { id },
		message: { primary: "report", secondary: [], suggestions: [] },
		range: { begin: position, end: position },
	};
}
