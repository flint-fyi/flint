import type { FinalizedFileResults } from "../running/finalizeFileResults.ts";
import type { FileCacheStorage } from "./cache.ts";
import type { LanguageReport } from "./languages.ts";
import type { FileReport } from "./reports.ts";

export interface FileResults {
	dependencies: Set<string>;
	languageReports: LanguageReport[];
	reports: readonly FileReport[];
}

export interface LintResults {
	allFilePaths: Set<string>;
	allFileResults: Map<string, FinalizedFileResults>;
	cached: Map<string, FileCacheStorage> | undefined;

	/**
	 * Content hashes of configs and dependencies, by path, from before linting or from the text linting read.
	 * Writing the cache hashes any others it needs.
	 */
	hashes?: ReadonlyMap<string, string>;
	ruleCount: number;
}

export interface LintResultsMaybeWithChanges extends LintResults {
	changed?: Set<string>;
}

export interface LintResultsWithChanges extends LintResults {
	changed: Set<string>;
}
