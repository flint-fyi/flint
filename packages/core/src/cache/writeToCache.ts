import { debugForFile } from "debug-for-file";

import { pathKey } from "@flint.fyi/utils";

import type { CacheStorage } from "../types/cache.ts";
import type { LinterHost } from "../types/host.ts";
import type { LintResults } from "../types/linting.ts";
import { cacheStorageSchema } from "./cacheFormat.ts";
import { getCacheFilePath } from "./getCacheFilePath.ts";
import {
	getCacheConfigFilePaths,
	getInstallMarkerPaths,
} from "./readFromCache.ts";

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

	const files: CacheStorage["files"] = {
		...Object.fromEntries(
			Array.from(lintResults.allFileResults, ([filePath, fileResults]) => [
				filePath,
				{
					...(fileResults.dependencies.size && {
						dependencies: Array.from(fileResults.dependencies).toSorted(
							(a, b) => a.localeCompare(b, "en-US"),
						),
					}),
					hash: fileResults.hash,
					...(fileResults.isGlobalDependency && { isGlobalDependency: true }),
					...(fileResults.languageReports.length && {
						languageReports: fileResults.languageReports,
					}),
					...(fileResults.missingDependencies.size && {
						missingDependencies: Array.from(
							fileResults.missingDependencies,
						).toSorted((a, b) => a.localeCompare(b, "en-US")),
					}),
					...(fileResults.reports.length && {
						reports: fileResults.reports,
					}),
				},
			]),
		),
		...(lintResults.cached &&
			Object.fromEntries(
				Array.from(lintResults.cached).filter(([filePath]) =>
					lintResults.allFilePaths.has(filePath),
				),
			)),
	};

	const caseSensitiveFS = host.isCaseSensitiveFS();
	const filePathKeys = new Set(
		Object.keys(files).map((filePath) => pathKey(filePath, caseSensitiveFS)),
	);
	const dependencies = new Set<string>();
	for (const file of Object.values(files)) {
		for (const dependency of file.dependencies ?? []) {
			if (!filePathKeys.has(pathKey(dependency, caseSensitiveFS))) {
				dependencies.add(dependency);
			}
		}
	}

	// Files that weren't hashed before linting or read while linting are hashed now.
	const configFilePaths = [
		...getCacheConfigFilePaths(configFileName),
		...getInstallMarkerPaths(host),
	];
	const knownHashes = lintResults.hashes ?? new Map<string, string>();
	const hashes = new Map([
		...(await host.hashFiles(
			[...configFilePaths, ...dependencies].filter(
				(filePath) => !knownHashes.has(filePath),
			),
		)),
		...knownHashes,
	]);
	const pickHashes = (filePaths: Iterable<string>): Record<string, string> =>
		Object.fromEntries(
			Array.from(filePaths).flatMap((filePath) => {
				const hash = hashes.get(filePath);
				return hash === undefined ? [] : [[filePath, hash]];
			}),
		);

	const storage: CacheStorage = {
		configs: pickHashes(configFilePaths),
		files,
		hashes: pickHashes(dependencies),
	};

	const encoded = cacheStorageSchema.safeEncode(storage);
	if (!encoded.success) {
		log("Failed to encode cache data: %s", encoded.error.message);
		return;
	}

	const cacheFilePath = getCacheFilePath(cacheLocation);
	await host.writeFile(cacheFilePath, encoded.data);
}
