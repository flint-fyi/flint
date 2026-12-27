import { debugForFile } from "debug-for-file";
import { dirname, join } from "pathe";

import { pathKey } from "@flint.fyi/utils";

import type { FileCacheStorage } from "../types/cache.ts";
import type { LinterHost } from "../types/host.ts";
import { cacheStorageSchema } from "./cacheFormat.ts";
import { getCacheFilePath } from "./getCacheFilePath.ts";

const log = debugForFile(import.meta.url);

export interface CacheReadResults {
	cached: Map<string, FileCacheStorage> | undefined;

	/**
	 * Content hashes of the configs, linted files, and cached dependencies before linting, by path.
	 */
	hashes: Map<string, string>;
}

/**
 * The config file and package.json are hardcoded to always be dependencies of all files.
 */
export function getCacheConfigFilePaths(configFilePath: string): string[] {
	return [configFilePath, "package.json"];
}

/**
 * Files package managers write on each install that change whenever the installed packages do,
 * in the working directory and each directory above it up to the repository root.
 * A project's lockfile isn't one, since it can change without an install.
 * Changing, adding, or removing any of them invalidates every file.
 */
export function getInstallMarkerPaths(host: LinterHost): string[] {
	const repositoryRoot = host.getRepositoryRoot();
	const markerPaths: string[] = [];
	let directory = host.getCurrentDirectory();
	while (true) {
		markerPaths.push(
			// Yarn Plug'n'Play
			join(directory, ".pnp.cjs"),
			...[
				// npm
				".package-lock.json",
				// pnpm
				".pnpm/lock.yaml",
				// upm
				".upm.lock",
				// vlt
				".vlt-lock.json",
				// Yarn 1
				".yarn-integrity",
				// Yarn 2+ with the node-modules linker
				".yarn-state.yml",
			].map((marker) => join(directory, "node_modules", marker)),
		);

		const parent = dirname(directory);
		if (directory === repositoryRoot || parent === directory) {
			return markerPaths;
		}
		directory = parent;
	}
}

export async function readFromCache(
	host: LinterHost,
	allFilePaths: Set<string>,
	configFilePath: string,
	cacheLocation: string | undefined,
): Promise<CacheReadResults> {
	const configFilePaths = getCacheConfigFilePaths(configFilePath);
	const installMarkerPaths = getInstallMarkerPaths(host);
	const cacheFilePath = getCacheFilePath(cacheLocation);
	const rawCacheString = await host.readFile(cacheFilePath);

	if (!rawCacheString) {
		log("Linting all %d file path(s) due to lack of cache.", allFilePaths.size);
		return {
			cached: undefined,
			hashes: await host.hashFiles([...configFilePaths, ...installMarkerPaths]),
		};
	}

	const decodeResult = cacheStorageSchema.safeDecode(rawCacheString);
	if (!decodeResult.success) {
		log(
			"Linting all %d file path(s) due to invalid cache data: %s",
			allFilePaths.size,
			decodeResult.error.message,
		);
		return {
			cached: undefined,
			hashes: await host.hashFiles([...configFilePaths, ...installMarkerPaths]),
		};
	}

	const cache = decodeResult.data;
	const cached = new Map(Object.entries(cache.files));
	const hashes = await host.hashFiles([
		...configFilePaths,
		...installMarkerPaths,
		...allFilePaths,
		...cached.keys(),
		...Object.keys(cache.hashes),
	]);
	const caseSensitiveFS = host.isCaseSensitiveFS();
	const allFilePathKeys = new Set(
		Array.from(allFilePaths, (filePath) => pathKey(filePath, caseSensitiveFS)),
	);

	for (const filePath of configFilePaths) {
		const hash = hashes.get(filePath);
		if (hash === undefined || hash !== cache.configs[filePath]) {
			log(
				"Linting all %d file path(s) due to changed content of %s",
				allFilePaths.size,
				filePath,
			);
			return { cached: undefined, hashes };
		}
	}

	for (const filePath of installMarkerPaths) {
		if (hashes.get(filePath) !== cache.configs[filePath]) {
			log(
				"Linting all %d file path(s) due to an install changing %s",
				allFilePaths.size,
				filePath,
			);
			return { cached: undefined, hashes };
		}
	}

	for (const [filePath, fileCached] of cached) {
		if (
			fileCached.isGlobalDependency &&
			hashes.get(filePath) !== fileCached.hash
		) {
			log(
				"Linting all %d file(s) because cache-invalidating file %s has changed",
				allFilePaths.size,
				filePath,
			);
			return { cached: undefined, hashes };
		}
	}

	for (const filePath of allFilePaths) {
		const fileCached = cached.get(filePath);
		if (!fileCached) {
			log("No cache available for: %s", filePath);
			continue;
		}

		const changedDependency =
			fileCached.dependencies?.find(isChangedDependency);
		if (changedDependency !== undefined) {
			log(
				"Directly invalidating cache for: %s due to changed content of dependency %s",
				filePath,
				changedDependency,
			);
			cached.delete(filePath);
			continue;
		}

		if (hashes.get(filePath) !== fileCached.hash) {
			log(
				"Directly invalidating cache for: %s due to changed content",
				filePath,
			);
			cached.delete(filePath);
		}
	}

	log(
		"Retrieved from %s: %d file(s) cached out of %d",
		cacheFilePath,
		cached.size,
		allFilePaths.size,
	);
	return { cached, hashes };

	function isChangedDependency(dependency: string): boolean {
		if (allFilePathKeys.has(pathKey(dependency, caseSensitiveFS))) {
			return false;
		}

		// Dependencies that didn't exist when the cache was written have no stored hash.
		const hashCached = cache.hashes[dependency];
		return hashCached === undefined || hashes.get(dependency) !== hashCached;
	}
}
