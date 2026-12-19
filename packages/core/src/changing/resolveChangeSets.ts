import type { ResolvedChangeSet } from "../types/changes.ts";
import type { FileResults } from "../types/linting.ts";
import { createReportSuggestionKey } from "./createReportSuggestionKey.ts";
import { resolveChange } from "./resolveChange.ts";

/**
 * Collects one change set for each fix and each requested suggestion in the results.
 */
export function resolveChangeSets(
	filesResults: Map<string, FileResults>,
	requestedSuggestions: Set<string>,
): ResolvedChangeSet[] {
	const changeSets: ResolvedChangeSet[] = [];

	for (const [absoluteFilePath, fileResults] of filesResults) {
		for (const report of fileResults.reports) {
			if (report.fix?.length) {
				changeSets.push(new Map([[absoluteFilePath, { patches: report.fix }]]));
			}

			for (const suggestion of report.suggestions ?? []) {
				if (
					requestedSuggestions.has(
						createReportSuggestionKey(report, suggestion),
					)
				) {
					changeSets.push(resolveChange(suggestion, absoluteFilePath));
				}
			}
		}
	}

	return changeSets;
}
