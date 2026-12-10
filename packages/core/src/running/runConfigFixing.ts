import { debugForFile } from "debug-for-file";
import { resolve } from "pathe";

import { getCacheFilePath } from "../cache/getCacheFilePath.ts";
import { writeToCache } from "../cache/writeToCache.ts";
import { applyChangesToFiles } from "../changing/applyChangesToFiles.ts";
import type { ProcessedConfigDefinition } from "../types/configs.ts";
import type { LinterHost } from "../types/host.ts";
import type { LintResultsWithChanges } from "../types/linting.ts";
import { runConfig } from "./runConfig.ts";

const log = debugForFile(import.meta.url);

export const maximumFixIterations = 10;

export interface RunConfigFixingOptions {
	cacheLocation?: string | undefined;
	ignoreCache: boolean;
	requestedSuggestions: Set<string>;
	skipLanguageReports: boolean;
}

export async function runConfigFixing(
	configDefinition: ProcessedConfigDefinition,
	host: LinterHost,
	{
		cacheLocation,
		ignoreCache,
		requestedSuggestions,
		skipLanguageReports,
	}: RunConfigFixingOptions,
): Promise<LintResultsWithChanges> {
	configDefinition = {
		...configDefinition,
		filePath: resolve(host.getCurrentDirectory(), configDefinition.filePath),
	};
	cacheLocation = resolve(
		host.getCurrentDirectory(),
		getCacheFilePath(cacheLocation || configDefinition.cacheLocation),
	);

	let changed = new Set<string>();
	let iteration = 0;

	while (true) {
		iteration += 1;
		log(
			"Starting fix iteration %d of maximum %d",
			iteration,
			maximumFixIterations,
		);

		// TODO: Investigate reusing file contents from previous iterations.
		// Why read file many times when only a few will do the trick?
		// Or, at least it should all be virtual...
		// https://github.com/flint-fyi/flint/issues/73
		// flint-disable-next-line performance/loopAwaits
		const lintResults = await runConfig(configDefinition, host, {
			cacheLocation,
			ignoreCache,
			skipCacheWrite: true,
			skipLanguageReports,
		});

		log("Applying fixes from file results.");

		// flint-disable-next-line performance/loopAwaits
		const fixedFilePaths = await applyChangesToFiles(
			host,
			lintResults.allFileResults,
			requestedSuggestions,
		);

		log("Fixed %d files.", fixedFilePaths.length);

		if (!fixedFilePaths.length) {
			log("No file changes found, stopping.");
			// flint-disable-next-line performance/loopAwaits
			await writeToCache(
				host,
				configDefinition.filePath,
				lintResults,
				cacheLocation,
			);
			return { ...lintResults, changed };
		}

		log("Applied changes to %d files.", fixedFilePaths.length);

		changed = changed.union(new Set(fixedFilePaths));

		if (iteration >= maximumFixIterations) {
			log("Reached maximum iterations of %d, verifying.", maximumFixIterations);
			// flint-disable-next-line performance/loopAwaits
			const finalLintResults = await runConfig(configDefinition, host, {
				cacheLocation,
				ignoreCache: true,
				skipLanguageReports,
			});
			return { ...finalLintResults, changed };
		}
	}
}
