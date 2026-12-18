import { debugForFile } from "debug-for-file";
import { resolve } from "pathe";

import { pathKey } from "@flint.fyi/utils";

import { DirectivesFilterer } from "../directives/DirectivesFilterer.ts";
import { directiveReports } from "../directives/reports/directiveReports.ts";
import type { LinterHost } from "../types/host.ts";
import type { LanguageReport } from "../types/languages.ts";
import type { FileReport } from "../types/reports.ts";
import type { LanguageAndFile } from "./types.ts";

const log = debugForFile(import.meta.url);

export interface FinalizedFileResults {
	dependencies: Set<string>;
	isGlobalDependency?: boolean;
	languageReports: LanguageReport[];
	missingDependencies: Set<string>;
	reports: readonly FileReport[];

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
 * For a single file path, collects its:
 *   - Cache dependencies: from each language file
 *   - LanguageReport: from each language file (if not skipped)
 *   - Reports: from rules reports by file path.
 */
export function finalizeFileResults(
	filePath: string,
	languageAndFiles: LanguageAndFile[],
	reports: FileReport[],
	host: LinterHost,
	timestamp: number,
	skipLanguageReports?: boolean,
): FinalizedFileResults {
	const directivesFilterer = new DirectivesFilterer();
	const fileDependencies = new Set<string>();
	const missingDependencies = new Set<string>();
	const languageReports: LanguageReport[] = [];
	let isGlobalDependency = false;

	for (const { file, language } of languageAndFiles) {
		if (file.directives) {
			log("Adding %d directives for file %s", file.directives.length, filePath);
			directivesFilterer.add(file.directives);
		}

		const cacheImpacts = file.getFileCacheImpacts?.(host);

		if (cacheImpacts?.isGlobalDependency) {
			isGlobalDependency = true;
			log(
				'File "%s" contains code that is global in nature and will invalidate the linting cache when changed.',
				filePath,
			);
		}

		for (const dependency of cacheImpacts?.dependencies ?? []) {
			const normalized = pathKey(
				resolve(host.getCurrentDirectory(), dependency),
				host.isCaseSensitiveFS(),
			);
			if (!fileDependencies.has(normalized)) {
				log("Adding file dependency %s for file %s", normalized, filePath);
				fileDependencies.add(normalized);
			}
		}

		for (const dependency of cacheImpacts?.missingDependencies ?? []) {
			missingDependencies.add(
				pathKey(
					resolve(host.getCurrentDirectory(), dependency),
					host.isCaseSensitiveFS(),
				),
			);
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

	const directiveReportsFromCollector: FileReport[] = [];
	for (const { file } of languageAndFiles) {
		if (file.reports) {
			directiveReportsFromCollector.push(...file.reports);
		}
	}

	const filterResult = directivesFilterer.filter(reports);

	const unusedDirectiveReports = filterResult.unusedDirectives.map(
		(directive) => directiveReports.createUnused(directive),
	);

	return {
		dependencies: fileDependencies,
		isGlobalDependency,
		languageReports,
		missingDependencies,
		reports: [
			...filterResult.reports,
			...directiveReportsFromCollector,
			...unusedDirectiveReports,
		],
		sourceText: languageAndFiles[0]?.file.about.sourceText,
		timestamp,
	};
}
