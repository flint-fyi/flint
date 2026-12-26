import { readFromCache } from "../cache/readFromCache.ts";
import type { LinterHost } from "../types/host.ts";
import type { LintResults } from "../types/linting.ts";
import type { LintSession } from "./LintSession.ts";

export interface LintSessionWithCacheOptions {
	cacheLocation?: string | undefined;
	ignoreCache?: boolean | undefined;
	skipLanguageReports?: boolean | undefined;
}

export async function lintSessionWithCache(
	session: LintSession,
	configFilePath: string,
	host: LinterHost,
	{
		cacheLocation,
		ignoreCache,
		skipLanguageReports = false,
	}: LintSessionWithCacheOptions,
): Promise<LintResults> {
	const cachedResults = ignoreCache
		? undefined
		: await readFromCache(
				host,
				session.allFilePaths,
				configFilePath,
				cacheLocation,
			);

	const cached = cachedResults?.files;
	if (cached) {
		session.restoreCachedResults(
			new Map(
				Array.from(cached).filter(([filePath]) =>
					session.allFilePaths.has(filePath),
				),
			),
		);

		const lintedResults = await session.lintChangedFiles(
			session.allFilePaths.difference(cached),
			{ skipLanguageReports },
		);
		for (const filePath of lintedResults.keys()) {
			cached.delete(filePath);
		}
	} else {
		await session.lintFiles(session.allFilePaths, { skipLanguageReports });
	}

	return {
		allFilePaths: session.allFilePaths,
		allFileResults: new Map(session.storedResults),
		cached,
		cachedFormatter: cachedResults?.formatter && {
			...cachedResults.formatter,
			formatted: cachedResults.formatter.formatted.intersection(
				cachedResults.files,
			),
		},
		ruleCount: session.ruleCount,
	};
}
