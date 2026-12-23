import { debugForFile } from "debug-for-file";

import type {
	CacheStorage,
	FileCacheStorage,
	FormatterCacheStorage,
} from "../types/cache.ts";
import type { LinterHost } from "../types/host.ts";
import type { LintResults } from "../types/linting.ts";
import { areFormatterCachesEqual } from "./areFormatterCachesEqual.ts";
import { cacheStorageSchema } from "./cacheFormat.ts";
import { getCacheFilePath } from "./getCacheFilePath.ts";

const log = debugForFile(import.meta.url);

export interface CacheFormatting {
	/**
	 * Files the formatter needed no changes to.
	 */
	formatted: Set<string>;

	formatter: FormatterCacheStorage;
}

export interface WriteToCacheOptions {
	/**
	 * Results of running the formatter, to record which files it needed no changes to.
	 */
	formatting?: CacheFormatting | undefined;

	/**
	 * Unix milliseconds to record for newly linted files, from before anything else wrote to them.
	 * Defaults to the current time.
	 */
	timestamp?: number | undefined;
}

export async function writeToCache(
	host: LinterHost,
	configFileName: string,
	lintResults: LintResults,
	cacheLocation: string | undefined,
	{ formatting, timestamp = Date.now() }: WriteToCacheOptions = {},
): Promise<void> {
	if (
		lintResults.cached?.size === lintResults.allFilePaths.size &&
		lintResults.allFilePaths.isSubsetOf(lintResults.cached) &&
		(!formatting || isFormattingCached(lintResults, formatting))
	) {
		log("Skipping cache write because every cached file is still current.");
		return;
	}

	const withFormatting = (
		filePath: string,
		fileCached: FileCacheStorage,
	): FileCacheStorage => {
		if (!formatting) {
			return fileCached;
		}

		if (formatting.formatted.has(filePath)) {
			return { ...fileCached, formatted: true };
		}

		const unformatted = { ...fileCached };
		delete unformatted.formatted;
		return unformatted;
	};

	const storage: CacheStorage = {
		configs: {
			// Fall back to 0 (not the current time) when the host can't report a
			// touch time: a fabricated "now" would mask later changes, whereas 0
			// forces a safe re-validation on the next run.
			[configFileName]: (await host.getFileTouchTime(configFileName)) ?? 0,
			"package.json": (await host.getFileTouchTime("package.json")) ?? 0,
		},
		files: {
			...Object.fromEntries(
				Array.from(lintResults.allFileResults, ([filePath, fileResults]) => [
					filePath,
					withFormatting(filePath, {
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
					}),
				]),
			),
			...(lintResults.cached &&
				Object.fromEntries(
					Array.from(lintResults.cached)
						.filter(([filePath]) => lintResults.allFilePaths.has(filePath))
						.map(([filePath, fileCached]) => [
							filePath,
							withFormatting(filePath, fileCached),
						]),
				)),
		},
	};

	const formatter = formatting?.formatter ?? lintResults.cachedFormatter;
	if (formatter) {
		storage.formatter = formatter;
	}

	const encoded = cacheStorageSchema.safeEncode(storage);
	if (!encoded.success) {
		log("Failed to encode cache data: %s", encoded.error.message);
		return;
	}

	const cacheFilePath = getCacheFilePath(cacheLocation);
	await host.writeFile(cacheFilePath, encoded.data);
}

function isFormattingCached(
	lintResults: LintResults,
	formatting: CacheFormatting,
): boolean {
	if (
		!areFormatterCachesEqual(lintResults.cachedFormatter, formatting.formatter)
	) {
		return false;
	}

	for (const filePath of lintResults.allFilePaths) {
		if (
			!!lintResults.cached?.get(filePath)?.formatted !==
			formatting.formatted.has(filePath)
		) {
			return false;
		}
	}

	return true;
}
