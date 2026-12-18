import { createHash } from "node:crypto";

import { describe, expect, it } from "vitest";

import { createVFSLinterHost } from "../host/createVFSLinterHost.ts";
import type { FileCacheStorage } from "../types/cache.ts";
import type { LanguageReport } from "../types/languages.ts";
import type { FileReport, ReportMessageData } from "../types/reports.ts";
import { readFromCache } from "./readFromCache.ts";
import { writeToCache } from "./writeToCache.ts";

const cacheLocation = "/root/cache.json";
const configFilePath = "/root/flint.config.ts";
const filePath = "/root/index.ts";
const dependencyPath = "/root/dep.ts";
const about = { id: "test/report", url: "https://example.com/report" };
const contentHash = createHash("sha256").update("content").digest("base64");
const range = {
	begin: { column: 1, line: 0, raw: 1 },
	end: { column: 3, line: 0, raw: 3 },
};

async function roundTrip(
	reports: FileReport[],
	languageReports: LanguageReport[] = [],
	isGlobalDependency?: boolean,
	hashes?: ReadonlyMap<string, string>,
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
						hash: contentHash,
						...(isGlobalDependency !== undefined && { isGlobalDependency }),
						languageReports,
						missingDependencies: new Set(),
						reports,
					},
				],
			]),
			cached: undefined,
			...(hashes && { hashes }),
			ruleCount: 1,
		},
		cacheLocation,
	);

	expect(await host.readFile(cacheLocation)).toEqual(expect.any(String));

	const checkpoint = await readFromCache(
		host,
		allFilePaths,
		configFilePath,
		cacheLocation,
	);

	// Any reported change, such as a dependency's, re-lints the file.
	return checkpoint?.changedFilePaths.size
		? undefined
		: checkpoint?.files.get(filePath);
}

describe(writeToCache, () => {
	it("stores dependency hashes from linting instead of hashing them again", async () => {
		expect(
			await roundTrip(
				[],
				[],
				undefined,
				new Map([[dependencyPath, "hash before an edit during linting"]]),
			),
		).toBeUndefined();
	});

	it.each([undefined, false, true])(
		"stores the global invalidation flag only when true: %s",
		async (isGlobalDependency) => {
			expect(await roundTrip([], [], isGlobalDependency)).toStrictEqual({
				dependencies: [dependencyPath],
				...(isGlobalDependency && { isGlobalDependency: true }),
				hash: contentHash,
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
			hash: contentHash,
			languageReports,
			reports,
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
			hash: contentHash,
			reports: [
				{
					about,
					message: { primary: "Report", secondary: [], suggestions: [] },
					range,
				},
			],
		});
	});
});
