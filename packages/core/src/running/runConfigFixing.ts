import { writeToCache } from "../cache/writeToCache.ts";
import { createRelayFileSystemWatcher } from "../host/createRelayFileSystemWatcher.ts";
import { withRelayFileSystemWatcher } from "../host/withRelayFileSystemWatcher.ts";
import type { ProcessedConfigDefinition } from "../types/configs.ts";
import type { LinterHost } from "../types/host.ts";
import type { LintResultsWithChanges } from "../types/linting.ts";
import { LintSession } from "./LintSession.ts";
import { lintSessionWithCache } from "./lintSessionWithCache.ts";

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
		cacheLocation: requestedCacheLocation,
		ignoreCache,
		requestedSuggestions,
		skipLanguageReports,
	}: RunConfigFixingOptions,
): Promise<LintResultsWithChanges> {
	const cacheLocation =
		requestedCacheLocation || configDefinition.cacheLocation;

	using session = await LintSession.create(
		configDefinition,
		withRelayFileSystemWatcher(
			host,
			createRelayFileSystemWatcher(host, {
				directoryPath: host.getCurrentDirectory(),
				ignoredPaths: [],
			}),
		),
	);

	const initialResults = await lintSessionWithCache(
		session,
		configDefinition.filePath,
		host,
		{ cacheLocation, ignoreCache, skipLanguageReports },
	);
	const { changed } = await session.fixFiles(initialResults.allFileResults, {
		requestedSuggestions,
		skipLanguageReports,
	});

	for (const [filePath, fileResults] of session.storedResults) {
		if (fileResults !== initialResults.allFileResults.get(filePath)) {
			initialResults.cached?.delete(filePath);
		}
	}

	const lintResults = {
		...initialResults,
		allFileResults: new Map(session.storedResults),
	};

	await writeToCache(
		host,
		configDefinition.filePath,
		lintResults,
		cacheLocation,
	);

	return { ...lintResults, changed };
}
