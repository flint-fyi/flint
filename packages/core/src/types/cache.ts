import type { LanguageReport } from "./languages.ts";
import type { FileReport } from "./reports.ts";

export interface CacheStorage {
	configs: Record<string, number>;
	files: Record<string, FileCacheStorage>;
	formatter?: FormatterCacheStorage;
}

export interface FileCacheImpacts {
	dependencies?: string[];
}

export interface FileCacheStorage extends FileCacheImpacts {
	/**
	 * Whether the formatter needed no changes to the file, or doesn't support it, the last time it ran.
	 * Missing if the formatter hasn't run since the file was linted.
	 */
	formatted?: boolean;

	isGlobalDependency?: true;
	languageReports?: LanguageReport[];

	/**
	 * Reports from the last time the file was linted.
	 */
	reports?: FileReport[];

	/**
	 * Unix milliseconds (`Date.now()`) of the last time the file was linted.
	 */
	timestamp: number;
}

/**
 * The formatter that last ran on files, used to tell whether its results still apply.
 */
export interface FormatterCacheStorage {
	/**
	 * Touch times of files that can change the formatter's output, such as its config files.
	 */
	configs: Record<string, number>;

	name: string;
}
