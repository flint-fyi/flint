import { CachedFactory } from "cached-factory";

import { getDisableNextLineRange } from "../directives/getDisableNextLineRange.ts";
import { isCommentDirectiveWithinFile } from "../directives/predicates.ts";
import type { FileChange } from "../types/changes.ts";
import type { LanguageFile } from "../types/languages.ts";
import type { FileReport } from "../types/reports.ts";
import type { LanguageAndFile } from "./types.ts";

type DisableDirectiveMapper = (report: FileReport) => FileReport;

export function createDisableDirectiveMapper(
	languageAndFiles: LanguageAndFile[],
): DisableDirectiveMapper | undefined {
	for (const { file: provider } of languageAndFiles) {
		const creator = provider.prepareDisableDirectives?.();
		if (!creator) {
			continue;
		}

		const { blockedLines, selectionsForRanges } = getDirectiveConflicts(
			provider,
			languageAndFiles,
		);
		const fileChanges = new Map<string, FileChange | undefined>();
		const lineChanges = new CachedFactory<
			string,
			Map<number, FileChange | undefined>
		>(() => new Map());

		return (report) => {
			const ruleId = report.about.id;
			const line = report.range.begin.line;
			const file = selectionsForRanges.has(ruleId)
				? undefined
				: fileChanges.getOrInsertComputed(ruleId, () =>
						creator.createFileChange(ruleId),
					);
			const nextLine = blockedLines.has(line)
				? undefined
				: lineChanges
						.get(ruleId)
						.getOrInsertComputed(line, () =>
							creator.createNextLineChange(line, ruleId),
						);
			if (!file && !nextLine) {
				return report;
			}

			return {
				...report,
				disableDirectives: {
					...(file && { file }),
					...(nextLine && { nextLine }),
				},
			};
		};
	}

	return undefined;
}

function getDirectiveConflicts(
	provider: LanguageFile,
	languageAndFiles: LanguageAndFile[],
): { blockedLines: Set<number>; selectionsForRanges: Set<string> } {
	const blockedLines = new Set<number>();
	const selectionsForRanges = new Set<string>();
	for (const { file } of languageAndFiles) {
		for (const directive of file.directives ?? []) {
			if (
				!isCommentDirectiveWithinFile(directive) ||
				directive.type === "disable-lines-end"
			) {
				continue;
			}

			for (const selection of directive.selections) {
				selectionsForRanges.add(selection);
			}

			// Only the language that parsed a directive can extend it without moving its target.
			if (file !== provider && directive.type === "disable-next-line") {
				const { begin, end } = getDisableNextLineRange(directive);
				for (let line = begin; line <= end; line++) {
					blockedLines.add(line);
				}
			}
		}
	}

	return { blockedLines, selectionsForRanges };
}
