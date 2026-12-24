import { debugForFile } from "debug-for-file";

import type { CacheStorage, FormatterCacheStorage } from "../types/cache.ts";
import type { LinterHost } from "../types/host.ts";
import type { LintResults } from "../types/linting.ts";
import { cacheStorageSchema } from "./cacheFormat.ts";
import { getCacheFilePath } from "./getCacheFilePath.ts";

const log = debugForFile(import.meta.url);

export interface WriteToCacheOptions {
	/**
	 * What to record about the formatter, if it changed since the cache was read.
	 */
	formatter?: FormatterCacheStorage | undefined;

	/**
	 * Unix milliseconds of when linting finished, so files and configs changed since then are re-linted.
	 * Defaults to the current time.
	 */
	timestamp?: number | undefined;
}

export async function writeToCache(
	host: LinterHost,
	configFileName: string,
	lintResults: LintResults,
	cacheLocation: string | undefined,
	{
		formatter = lintResults.cachedFormatter,
		timestamp = Date.now(),
	}: WriteToCacheOptions = {},
): Promise<void> {
	if (
		lintResults.cached?.size === lintResults.allFilePaths.size &&
		lintResults.allFilePaths.isSubsetOf(lintResults.cached) &&
		formatter === lintResults.cachedFormatter
	) {
		log("Skipping cache write because every cached file is still current.");
		return;
	}

	const getConfigTimestamp = async (filePath: string): Promise<number> =>
		// Fall back to 0 (not the current time) when the host can't report a
		// touch time: a fabricated "now" would mask later changes, whereas 0
		// forces a safe re-validation on the next run.
		Math.min((await host.getFileTouchTime(filePath)) ?? 0, timestamp);

	const storage: CacheStorage = {
		configs: {
			[configFileName]: await getConfigTimestamp(configFileName),
			"package.json": await getConfigTimestamp("package.json"),
		},
		files: {
			...Object.fromEntries(
				Array.from(lintResults.allFileResults, ([filePath, fileResults]) => [
					filePath,
					{
						...(fileResults.dependencies.size && {
							dependencies: Array.from(fileResults.dependencies).toSorted(
								(a, b) => a.localeCompare(b, "en-US"),
							),
						}),
						...(fileResults.isGlobalDependency && { isGlobalDependency: true }),
						...(fileResults.languageReports.length && {
							languageReports: fileResults.languageReports,
						}),
						...(fileResults.reports.length && {
							reports: fileResults.reports,
						}),
						timestamp,
					},
				]),
			),
			...(lintResults.cached &&
				Object.fromEntries(
					Array.from(lintResults.cached).filter(([filePath]) =>
						lintResults.allFilePaths.has(filePath),
					),
				)),
		},
		...(formatter && { formatter }),
	};

	const encoded = cacheStorageSchema.safeEncode(storage);
	if (!encoded.success) {
		log("Failed to encode cache data: %s", encoded.error.message);
		return;
	}

	const cacheFilePath = getCacheFilePath(cacheLocation);
	await host.writeFile(cacheFilePath, encoded.data);
}
