import { CachedFactory } from "cached-factory";

import type { FileChangeset } from "../types/changes.ts";
import type { FileResults } from "../types/linting.ts";
import type { FileReport } from "../types/reports.ts";
import { createReportSuggestionKey } from "./createReportSuggestionKey.ts";
import { resolveChange } from "./resolveChange.ts";

export function resolveChangesByFile(
	filesResults: Map<string, FileResults>,
	requestedSuggestions: Set<string>,
): [filePath: string, changeset: FileChangeset[]][] {
	const changeSetsByFile = new CachedFactory<string, FileChangeset[]>(() => []);

	function collectReportFix(absoluteFilePath: string, report: FileReport) {
		if (report.fix?.length) {
			changeSetsByFile.get(absoluteFilePath).push({ patches: report.fix });
		}
	}

	function collectReportSuggestions(
		absoluteFilePath: string,
		report: FileReport,
	) {
		for (const suggestion of report.suggestions ?? []) {
			const key = createReportSuggestionKey(report, suggestion);
			if (requestedSuggestions.has(key)) {
				const resolved = resolveChange(suggestion, absoluteFilePath);

				for (const [filePath, changes] of Map.groupBy(
					resolved.patches.flat(),
					(change) => change.filePath,
				)) {
					changeSetsByFile.get(filePath).push({ patches: changes });
				}
			}
		}
	}

	for (const [absoluteFilePath, fileResults] of Array.from(filesResults)) {
		for (const report of fileResults.reports) {
			collectReportFix(absoluteFilePath, report);
			collectReportSuggestions(absoluteFilePath, report);
		}
	}

	return Array.from(changeSetsByFile.entries());
}
