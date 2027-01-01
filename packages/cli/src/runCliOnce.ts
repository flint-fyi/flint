import { debugForFile } from "debug-for-file";

import {
	createRelayFileSystemWatcher,
	HostLintSession,
	readFromCache,
	withRelayFileSystemWatcher,
	writeToCache,
	type LinterHost,
	type LintResults,
	type LintResultsMaybeWithChanges,
	type ProcessedConfigDefinition,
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

	const lintResults = await lintConfig(
		configDefinition,
		host,
		configFileName,
		values,
	);

	const exitCode = await renderCliResults(host, lintResults, renderer, values, {
		ignoreCache,
		startTime,
	});

	return { exitCode, lintResults };
}

/**
 * Lints, fixes, and writes the cache in a session that is disposed on return,
 * so its language files are released before formatting and rendering.
 */
async function lintConfig(
	configDefinition: ProcessedConfigDefinition,
	host: LinterHost,
	configFileName: string,
	values: OptionsValues,
): Promise<LintResultsMaybeWithChanges> {
	const cacheLocation =
		values["cache-location"] || configDefinition.cacheLocation;
	const skipLanguageReports = values["skip-language-reports"] ?? false;

	// Fix writes notify the session's watchers, such as TypeScript's, before re-linting.
	using session = await HostLintSession.create(
		configDefinition,
		values.fix
			? withRelayFileSystemWatcher(
					host,
					createRelayFileSystemWatcher(host, {
						directoryPath: host.getCurrentDirectory(),
						ignoredPaths: [],
					}),
				)
			: host,
	);
	const { allFileResults } = await session.lint({
		checkpoint: values["cache-ignore"]
			? undefined
			: await readFromCache(
					host,
					session.allFilePaths,
					configFileName,
					cacheLocation,
				),
		skipLanguageReports,
	});
	const changed = values.fix
		? (
				await session.fixFiles(allFileResults, {
					requestedSuggestions: new Set(values["fix-suggestions"]),
					skipLanguageReports,
				})
			).changed
		: undefined;
	const lintResults = { ...session.getResults(), ...(changed && { changed }) };
	await writeToCache(host, configFileName, lintResults, cacheLocation);

	return lintResults;
}
