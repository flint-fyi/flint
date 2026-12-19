import { CachedFactory } from "cached-factory";
import { debugForFile } from "debug-for-file";
import { dirname, join, resolve } from "pathe";

import { pathKey } from "@flint.fyi/utils";

import type { FileCacheStorage } from "../types/cache.ts";
import type { LinterHost } from "../types/host.ts";
import { cacheStorageSchema } from "./cacheFormat.ts";
import { getCacheFilePath } from "./getCacheFilePath.ts";

const log = debugForFile(import.meta.url);

export interface ValidatedCacheCheckpoint {
	changedFilePaths: Set<string>;
	files: Map<string, FileCacheStorage>;

	/**
	 * Content hashes of the configs, linted files, and cached dependencies before linting, by path.
	 */
	hashes: Map<string, string>;
}

/**
 * The Flint config decides every file's rules and options, so it is a dependency of every file.
 * Languages report other files, such as each file's package.json, as that file's dependencies.
 */
export function getCacheConfigFilePaths(configFilePath: string): string[] {
	return [configFilePath];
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
): Promise<undefined | ValidatedCacheCheckpoint> {
	const configFilePaths = getCacheConfigFilePaths(configFilePath);
	const installMarkerPaths = getInstallMarkerPaths(host);
	const rawCacheString = await host.readFile(getCacheFilePath(cacheLocation));
	if (!rawCacheString) {
		return undefined;
	}
	const decoded = cacheStorageSchema.safeDecode(rawCacheString);
	if (!decoded.success) {
		log("Ignoring an incompatible cache checkpoint.");
		return undefined;
	}
	const cache = decoded.data;
	const files = new Map(Object.entries(cache.files));
	const hashes = await host.hashFiles([
		...configFilePaths,
		...installMarkerPaths,
		...allFilePaths,
		...files.keys(),
		...Object.keys(cache.hashes),
		...files.values().flatMap((file) => file.missingDependencies ?? []),
	]);

	for (const filePath of configFilePaths) {
		const hash = hashes.get(filePath);
		if (hash === undefined || hash !== cache.configs[filePath]) {
			return undefined;
		}
	}

	for (const filePath of installMarkerPaths) {
		if (hashes.get(filePath) !== cache.configs[filePath]) {
			log(
				"Ignoring the cache checkpoint because an install changed %s.",
				filePath,
			);
			return undefined;
		}
	}

	const changedFilePaths = new Set<string>();
	const keys = new CachedFactory((filePath: string) =>
		pathKey(
			resolve(host.getCurrentDirectory(), filePath),
			host.isCaseSensitiveFS(),
		),
	);
	const allFileKeys = new Set(
		Array.from(allFilePaths, (filePath) => keys.get(filePath)),
	);
	const isChangedDependency = (dependency: string): boolean => {
		if (allFileKeys.has(keys.get(dependency))) {
			return false;
		}
		// Dependencies that didn't exist when the cache was written have no stored hash.
		const hash = cache.hashes[dependency];
		return hash === undefined || hashes.get(dependency) !== hash;
	};
	for (const [filePath, file] of files) {
		if (hashes.get(filePath) !== file.hash) {
			changedFilePaths.add(filePath);
		}
		for (const dependency of file.dependencies ?? []) {
			if (isChangedDependency(dependency)) {
				changedFilePaths.add(dependency);
			}
		}
		for (const dependency of file.missingDependencies ?? []) {
			if (hashes.has(dependency)) {
				changedFilePaths.add(dependency);
			}
		}
	}
	for (const filePath of allFilePaths.difference(files)) {
		changedFilePaths.add(filePath);
	}
	return { changedFilePaths, files, hashes };
}
