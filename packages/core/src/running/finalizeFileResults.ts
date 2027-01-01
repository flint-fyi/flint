import { debugForFile } from "debug-for-file";
import { resolve } from "pathe";

import { pathKey } from "@flint.fyi/utils";

import { DirectivesFilterer } from "../directives/DirectivesFilterer.ts";
import { directiveReports } from "../directives/reports/directiveReports.ts";
import type { CommentDirective } from "../types/directives.ts";
import type { LinterHost } from "../types/host.ts";
import type { LanguageReport } from "../types/languages.ts";
import type { FileReport } from "../types/reports.ts";
import type { LanguageAndFile } from "./types.ts";

const log = debugForFile(import.meta.url);

export interface FinalizedFileResults {
	dependencies: Set<string>;
	isGlobalDependency?: boolean;
	languageReports: LanguageReport[];
	reports: FileReport[];

	/**
	 * Text the reports' ranges and changes were computed against.
	 * Absent for results restored from the cache.
	 */
	sourceText?: string | undefined;

	/**
	 * Unix milliseconds at the start of the lint pass that produced these results.
	 */
	timestamp: number;
}

/**
 * Results read from a file's language files, which can be disposed afterwards.
 */
export interface LanguageFileResults {
	dependencies: Set<string>;
	directives: CommentDirective[];
	isGlobalDependency: boolean;
	languageReports: LanguageReport[];

	/**
	 * Reports the languages created themselves, such as for invalid directives.
	 */
	reports: FileReport[];
	sourceText: string | undefined;
}

/**
 * For a single file path, collects its:
 *   - Cache dependencies: from each language file
 *   - Directives: from each language file
 *   - LanguageReport: from each language file (if not skipped).
 */
export function collectLanguageFileResults(
	filePath: string,
	languageAndFiles: LanguageAndFile[],
	host: LinterHost,
	skipLanguageReports?: boolean,
): LanguageFileResults {
	const directives: CommentDirective[] = [];
	const fileDependencies = new Set<string>();
	const languageReports: LanguageReport[] = [];
	let isGlobalDependency = false;

	for (const { file, language } of languageAndFiles) {
		if (file.directives) {
			log("Adding %d directives for file %s", file.directives.length, filePath);
			directives.push(...file.directives);
		}

		const cacheImpacts = file.getFileCacheImpacts?.(host);

		if (cacheImpacts?.isGlobalDependency) {
			isGlobalDependency = true;
			log(
				'File "%s" contains code that is global in nature and will invalidate the linting cache when changed.',
				filePath,
			);
		}

		if (cacheImpacts?.dependencies) {
			for (const dependency of cacheImpacts.dependencies) {
				const normalized = pathKey(
					resolve(host.getCurrentDirectory(), dependency),
					host.isCaseSensitiveFS(),
				);
				if (!fileDependencies.has(normalized)) {
					log("Adding file dependency %s for file %s", normalized, filePath);
					fileDependencies.add(normalized);
				}
			}
		}

		if (!skipLanguageReports && file.getLanguageReports) {
			log(
				"Retrieving %s language reports for file %s",
				language.about.name,
				filePath,
			);
			languageReports.push(...file.getLanguageReports(host));
			log(
				"Retrieved %s language reports for file %s",
				language.about.name,
				filePath,
			);
		}
	}

	return {
		dependencies: fileDependencies,
		directives,
		isGlobalDependency,
		languageReports,
		reports: languageAndFiles.flatMap(({ file }) => file.reports ?? []),
		sourceText: languageAndFiles[0]?.file.about.sourceText,
	};
}

/**
 * Joins a file's language results with its rule reports, filtered by its directives.
 */
export function finalizeFileResults(
	{ directives, reports, ...languageFileResults }: LanguageFileResults,
	ruleReports: FileReport[],
	timestamp: number,
): FinalizedFileResults {
	const directivesFilterer = new DirectivesFilterer();
	directivesFilterer.add(directives);
	const filterResult = directivesFilterer.filter(ruleReports);

	return {
		...languageFileResults,
		reports: [
			...filterResult.reports,
			...reports,
			...filterResult.unusedDirectives.map((directive) =>
				directiveReports.createUnused(directive),
			),
		],
		timestamp,
	};
}
