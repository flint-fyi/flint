import type { LanguageReport } from "./languages.ts";
import type { FileReport } from "./reports.ts";

export interface CacheStorage {
	/**
	 * Content hashes of files whose changes invalidate every file, by path.
	 */
	configs: Record<string, string>;
	files: Record<string, FileCacheStorage>;

	/**
	 * Content hashes of dependencies that aren't linted files, by path.
	 */
	hashes: Record<string, string>;
}

export interface FileCacheImpacts {
	dependencies?: string[];
	missingDependencies?: string[];
}

export interface FileCacheStorage extends FileCacheImpacts {
	/**
	 * Content hash of the source text the file was last linted with.
	 */
	hash: string;
	isGlobalDependency?: true;
	languageReports?: LanguageReport[];

	/**
	 * Reports from the last time the file was linted.
	 */
	reports?: readonly FileReport[];
}
