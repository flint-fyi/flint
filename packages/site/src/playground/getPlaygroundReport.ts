import {
	formatReport,
	isSuggestionForFiles,
	type FileChange,
	type FileReport,
} from "@flint.fyi/core";

import type { PlaygroundChange, PlaygroundReport } from "./types.ts";

/**
 * Converts a Flint report into what the playground shows.
 * Suggestions that change other files are left out, since the playground edits one file at a time.
 */
export function getPlaygroundReport(report: FileReport): PlaygroundReport {
	const suggestions = (report.suggestions ?? []).flatMap((suggestion) =>
		isSuggestionForFiles(suggestion)
			? []
			: [{ changes: [getPlaygroundChange(suggestion)], id: suggestion.id }],
	);

	return {
		begin: report.range.begin.raw,
		column: report.range.begin.column,
		end: report.range.end.raw,
		...(report.fix && { fix: report.fix.map(getPlaygroundChange) }),
		id: report.about.id,
		line: report.range.begin.line,
		message: formatReport(report.data, report.message.primary),
		source: "flint",
		...(suggestions.length && { suggestions }),
		...(report.about.url && { url: report.about.url }),
	};
}

function getPlaygroundChange(change: FileChange): PlaygroundChange {
	return {
		begin: change.range.begin,
		end: change.range.end,
		text: change.text,
	};
}
