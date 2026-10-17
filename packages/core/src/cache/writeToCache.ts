import { debugForFile } from "debug-for-file";
import { resolve } from "pathe";

import type { CacheStorage } from "../types/cache.ts";
import type { LinterHost } from "../types/host.ts";
import type { LintResults } from "../types/linting.ts";
import { cacheStorageSchema } from "./cacheFormat.ts";
import { getCacheFilePath } from "./getCacheFilePath.ts";

const log = debugForFile(import.meta.url);

export async function writeToCache(
	host: LinterHost,
	configFileName: string,
	lintResults: LintResults,
	cacheLocation: string | undefined,
): Promise<void> {
	if (
		lintResults.cached?.size === lintResults.allFilePaths.size &&
		lintResults.allFilePaths.isSubsetOf(lintResults.cached)
	) {
		log("Skipping cache write because every cached file is still current.");
		return;
	}

	const timestamp = Date.now();
	const packageFilePath = resolve(host.getCurrentDirectory(), "package.json");

	const storage: CacheStorage = {
		configs: {
			// Fall back to 0 (not the current time) when the host can't report a
			// touch time: a fabricated "now" would mask later changes, whereas 0
			// forces a safe re-validation on the next run.
			[configFileName]: (await host.getFileTouchTime(configFileName)) ?? 0,
			[packageFilePath]: (await host.getFileTouchTime(packageFilePath)) ?? 0,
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
	};

	const encoded = cacheStorageSchema.safeEncode(storage);
	if (!encoded.success) {
		log("Failed to encode cache data: %s", encoded.error.message);
		return;
	}

	const cacheFilePath = getCacheFilePath(cacheLocation);
	await host.writeFile(cacheFilePath, encoded.data);
}
