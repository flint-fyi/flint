import { describe, expect, it } from "vitest";

import { createVFSLinterHost } from "../host/createVFSLinterHost.ts";
import type { FileCacheStorage } from "../types/cache.ts";
import type { VFSLinterHost } from "../types/host.ts";
import type { LanguageReport } from "../types/languages.ts";
import type { LintResults } from "../types/linting.ts";
import type { FileReport, ReportMessageData } from "../types/reports.ts";
import { readFromCache } from "./readFromCache.ts";
import { writeToCache } from "./writeToCache.ts";

const cacheLocation = "/root/cache.json";
const configFilePath = "/root/flint.config.ts";
const filePath = "/root/index.ts";
const dependencyPath = "/root/dep.ts";
// After the files are written, so that reading the cache keeps them.
const laterTimestamp = Date.now() + 60_000;
const about = { id: "test/report", url: "https://example.com/report" };
const range = {
	begin: { column: 1, line: 0, raw: 1 },
	end: { column: 3, line: 0, raw: 3 },
};

async function roundTrip(
	reports: FileReport[],
	languageReports: LanguageReport[] = [],
	isGlobalDependency?: boolean,
): Promise<FileCacheStorage | undefined> {
	const host = createVFSLinterHost({ caseSensitive: true, cwd: "/root" });
	const allFilePaths = new Set([filePath]);
	for (const path of [
		configFilePath,
		filePath,
		"package.json",
		dependencyPath,
	]) {
		host.vfsUpsertFile(path, "content");
	}

	await writeToCache(
		host,
		configFilePath,
		{
			allFilePaths,
			allFileResults: new Map([
				[
					filePath,
					{
						dependencies: new Set([dependencyPath]),
						...(isGlobalDependency !== undefined && { isGlobalDependency }),
						languageReports,
						reports,
					},
				],
			]),
			cached: undefined,
			ruleCount: 1,
		},
		cacheLocation,
	);

	expect(await host.readFile(cacheLocation)).toEqual(expect.any(String));

	const cached = await readFromCache(
		host,
		allFilePaths,
		configFilePath,
		cacheLocation,
	);

	return cached?.files.get(filePath);
}

describe(writeToCache, () => {
	it.each([undefined, false, true])(
		"stores the global invalidation flag only when true: %s",
		async (isGlobalDependency) => {
			expect(await roundTrip([], [], isGlobalDependency)).toStrictEqual({
				dependencies: [dependencyPath],
				...(isGlobalDependency && { isGlobalDependency: true }),
				timestamp: expect.any(Number),
			});
		},
	);

	it.each<ReportMessageData>([
		{ primary: "Report", secondary: [], suggestions: [] },
		{ primary: "Report", secondary: ["Details"], suggestions: [] },
		{ primary: "Report", secondary: [], suggestions: ["Recommendation"] },
		{
			primary: "Report",
			secondary: ["Details"],
			suggestions: ["Recommendation"],
		},
	])("round-trips report content with message %j", async (message) => {
		const reports: FileReport[] = [
			{
				about,
				data: { blank: "", count: 0, enabled: false, name: "example" },
				dependencies: [],
				fix: [{ range: { begin: 1, end: 3 }, text: "" }],
				message,
				range,
				suggestions: [
					{ id: "replace", range: { begin: 1, end: 3 }, text: "replacement" },
					{ files: { [dependencyPath]: [] }, id: "multiple" },
				],
			},
		];
		const languageReports = [
			{
				code: "",
				kind: "syntax" as const,
				source: "parser",
				text: "Diagnostic",
			},
		];

		expect(await roundTrip(reports, languageReports)).toEqual({
			dependencies: [dependencyPath],
			languageReports,
			reports,
			timestamp: expect.any(Number),
		});
	});

	it("round-trips reports with explicitly undefined optional properties", async () => {
		const reports: FileReport[] = [
			{
				about,
				data: undefined,
				fix: undefined,
				message: { primary: "Report", secondary: [], suggestions: [] },
				range,
				suggestions: undefined,
			},
		];

		expect(await roundTrip(reports)).toEqual({
			dependencies: [dependencyPath],
			reports: [
				{
					about,
					message: { primary: "Report", secondary: [], suggestions: [] },
					range,
				},
			],
			timestamp: expect.any(Number),
		});
	});

	it("records formatted files, the formatter, and the given timestamp when given formatting", async () => {
		const host = createHost();
		const formatter = { configs: { "/root/biome.json": 1 }, name: "biome" };

		await writeToCache(
			host,
			configFilePath,
			createLintResults(
				new Map([[dependencyPath, { timestamp: laterTimestamp }]]),
			),
			cacheLocation,
			{
				formatting: { formatted: new Set([filePath]), formatter },
				timestamp: laterTimestamp,
			},
		);

		expect(
			await readFromCache(
				host,
				new Set([dependencyPath, filePath]),
				configFilePath,
				cacheLocation,
			),
		).toEqual({
			files: new Map([
				[dependencyPath, { formatted: false, timestamp: laterTimestamp }],
				[filePath, { formatted: true, timestamp: laterTimestamp }],
			]),
			formatter,
		});
	});

	it("keeps cached formatted flags and formatter when not given formatting", async () => {
		const host = createHost();
		const formatter = { configs: {}, name: "biome" };

		await writeToCache(
			host,
			configFilePath,
			{
				...createLintResults(
					new Map([
						[dependencyPath, { formatted: true, timestamp: laterTimestamp }],
					]),
				),
				cachedFormatter: formatter,
			},
			cacheLocation,
		);

		expect(
			await readFromCache(
				host,
				new Set([dependencyPath, filePath]),
				configFilePath,
				cacheLocation,
			),
		).toEqual({
			files: new Map([
				[dependencyPath, { formatted: true, timestamp: laterTimestamp }],
				[filePath, { timestamp: expect.any(Number) }],
			]),
			formatter,
		});
	});

	it.each([
		["skips writing", new Set([filePath]), "biome", false],
		["writes", new Set<string>(), "biome", true],
		["writes", new Set([filePath]), "prettier", true],
	])(
		"%s when every file is cached and formatted files are %o with formatter %s",
		async (_, formatted, name, written) => {
			const host = createHost();
			const lintResults: LintResults = {
				allFilePaths: new Set([filePath]),
				allFileResults: new Map(),
				cached: new Map([
					[filePath, { formatted: true, timestamp: laterTimestamp }],
				]),
				cachedFormatter: { configs: {}, name: "biome" },
				ruleCount: 1,
			};

			await writeToCache(host, configFilePath, lintResults, cacheLocation, {
				formatting: { formatted, formatter: { configs: {}, name } },
			});

			expect(typeof (await host.readFile(cacheLocation))).toBe(
				written ? "string" : "undefined",
			);
		},
	);
});

function createHost(): VFSLinterHost {
	const host = createVFSLinterHost({ caseSensitive: true, cwd: "/root" });
	for (const path of [
		configFilePath,
		filePath,
		"package.json",
		dependencyPath,
	]) {
		host.vfsUpsertFile(path, "content");
	}
	return host;
}

function createLintResults(cached: Map<string, FileCacheStorage>): LintResults {
	return {
		allFilePaths: new Set([dependencyPath, filePath]),
		allFileResults: new Map([
			[filePath, { dependencies: new Set(), languageReports: [], reports: [] }],
		]),
		cached,
		ruleCount: 1,
	};
}
