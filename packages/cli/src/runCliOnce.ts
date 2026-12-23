import { debugForFile } from "debug-for-file";

import {
	runConfig,
	runConfigFixing,
	writeToCache,
	type LinterHost,
	type LintResults,
} from "@flint.fyi/core";

import { loadConfigDefinition } from "./loadConfigDefinition.ts";
import type { OptionsValues } from "./options.ts";
import { renderCliResults } from "./renderCliResults.ts";
import type { Renderer } from "./renderers/types.ts";

const log = debugForFile(import.meta.url);

export interface CliResult {
	exitCode: number;
	lintResults: LintResults | undefined;
}

export async function runCliOnce(
	host: LinterHost,
	configFileName: string,
	renderer: Renderer,
	values: OptionsValues,
): Promise<CliResult> {
	const configDefinition = await loadConfigDefinition(host, configFileName);
	if (configDefinition === undefined) {
		return { exitCode: 2, lintResults: undefined };
	}

	log("Running with Flint in single-run mode with config: %s", configFileName);
	renderer.announce();

	const startTime = performance.now();

	const ignoreCache = values["cache-ignore"] ?? false;

	const skipLanguageReports = values["skip-language-reports"] ?? false;

	const cacheLocation =
		values["cache-location"] || configDefinition.cacheLocation;

	const lintResults = await (values.fix
		? runConfigFixing(configDefinition, host, {
				cacheLocation,
				ignoreCache,
				requestedSuggestions: new Set(values["fix-suggestions"]),
				skipCacheWrite: true,
				skipLanguageReports,
			})
		: runConfig(configDefinition, host, {
				cacheLocation,
				ignoreCache,
				skipCacheWrite: true,
				skipLanguageReports,
			}));

	// Taken before the formatter can write to files, so the next run re-lints them.
	const lintedTimestamp = Date.now();

	const exitCode = await renderCliResults(host, lintResults, renderer, values, {
		ignoreCache,
		startTime,
		writeCache: async (formatting) => {
			await writeToCache(
				host,
				configDefinition.filePath,
				lintResults,
				cacheLocation,
				{ formatting, timestamp: lintedTimestamp },
			);
		},
	});

	return { exitCode, lintResults };
}
