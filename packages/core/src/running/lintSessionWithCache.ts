import {
	getCacheConfigFilePaths,
	getInstallMarkerPaths,
	readFromCache,
} from "../cache/readFromCache.ts";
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
	const configFilePaths = [
		...getCacheConfigFilePaths(configFilePath),
		...getInstallMarkerPaths(host),
	];
	const { cached, hashes: hashesBefore } = ignoreCache
		? { cached: undefined, hashes: await host.hashFiles(configFilePaths) }
		: await readFromCache(
				host,
				session.allFilePaths,
				configFilePath,
				cacheLocation,
			);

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

	// Hashes from before linting take precedence, so a file changed during linting differs from its stored hash.
	const dependencies = new Set(configFilePaths);
	for (const [filePath, fileResults] of session.storedResults) {
		if (cached?.has(filePath)) {
			continue;
		}
		for (const dependency of fileResults.dependencies) {
			dependencies.add(dependency);
		}
	}

	return {
		allFilePaths: session.allFilePaths,
		allFileResults: new Map(session.storedResults),
		cached,
		hashes: new Map([
			...(await session.hashTextsRead(dependencies)),
			...hashesBefore,
		]),
		ruleCount: session.ruleCount,
	};
}
