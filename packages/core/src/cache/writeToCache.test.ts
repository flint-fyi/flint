import { describe, expect, it } from "vitest";

import { createVFSLinterHost } from "../host/createVFSLinterHost.ts";
import type {
	FileCacheStorage,
	FormatterCacheStorage,
} from "../types/cache.ts";
import type { VFSLinterHost } from "../types/host.ts";
import type { LanguageReport } from "../types/languages.ts";
import type { LintResults } from "../types/linting.ts";
import type { FileReport, ReportMessageData } from "../types/reports.ts";
import { readFromCache, type CachedResults } from "./readFromCache.ts";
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
	const host = createHost();

	await writeToCache(
		host,
		configFilePath,
		{
			allFilePaths: new Set([filePath]),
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

	return (await read(host))?.files.get(filePath);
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

	it("records the given formatter and timestamp when every file isn't cached", async () => {
		const host = createHost();
		const formatter = createFormatterCache("biome", dependencyPath, filePath);

		await writeToCache(
			host,
			configFilePath,
			{
				...createLintResults(
					new Map([[dependencyPath, { timestamp: laterTimestamp }]]),
				),
				cachedFormatter: createFormatterCache("prettier"),
			},
			cacheLocation,
			{ formatter, timestamp: laterTimestamp },
		);

		expect(await read(host)).toEqual({
			files: new Map([
				[dependencyPath, { timestamp: laterTimestamp }],
				[filePath, { timestamp: laterTimestamp }],
			]),
			formatter,
		});
	});

	it("keeps the cached formatter when not given a formatter", async () => {
		const host = createHost();
		const cachedFormatter = createFormatterCache("biome", dependencyPath);

		await writeToCache(
			host,
			configFilePath,
			{ ...createLintResults(new Map()), cachedFormatter },
			cacheLocation,
		);

		expect((await read(host))?.formatter).toEqual(cachedFormatter);
	});

	it.each([
		["skips writing", undefined],
		["writes", createFormatterCache("prettier")],
	])(
		"%s when every file is cached and the given formatter is %o",
		async (behavior, formatter) => {
			const host = createHost();

			await writeToCache(
				host,
				configFilePath,
				{
					...createLintResults(
						new Map([
							[dependencyPath, { timestamp: laterTimestamp }],
							[filePath, { timestamp: laterTimestamp }],
						]),
					),
					cachedFormatter: createFormatterCache("biome"),
				},
				cacheLocation,
				{ formatter },
			);

			expect((await read(host))?.formatter).toEqual(formatter);
			expect(host.vfsListFiles().has(cacheLocation)).toBe(
				behavior === "writes",
			);
		},
	);
});

function createFormatterCache(
	name: string,
	...formatted: string[]
): FormatterCacheStorage {
	return {
		configs: { "/root/biome.json": 1 },
		formatted: new Set(formatted),
		name,
	};
}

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

async function read(host: VFSLinterHost): Promise<CachedResults | undefined> {
	return await readFromCache(
		host,
		new Set([dependencyPath, filePath]),
		configFilePath,
		cacheLocation,
	);
}
