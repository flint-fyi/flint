import {
	getColumnAndLineOfPosition,
	type LanguageReport,
	type NormalizedReportRangeObject,
} from "@flint.fyi/core";

import type { PresenterVirtualFile } from "../types.ts";

export interface PresentableReport {
	id: string;
	message: string;
	range: NormalizedReportRangeObject | undefined;
	url?: string | undefined;
}

export function compareReportPositions(
	a: Pick<PresentableReport, "range">,
	b: Pick<PresentableReport, "range">,
): number {
	if (!a.range || !b.range) {
		return Number(!!a.range) - Number(!!b.range);
	}

	return a.range.begin.line === b.range.begin.line
		? a.range.begin.column - b.range.begin.column
		: a.range.begin.line - b.range.begin.line;
}

export function normalizeLanguageReport(
	file: PresenterVirtualFile,
	languageReport: LanguageReport,
): PresentableReport {
	return {
		id: languageReport.code ?? languageReport.source ?? "language",
		message: languageReport.text,
		range: languageReport.range && {
			begin: getColumnAndLineOfPosition(file, languageReport.range.begin),
			end: getColumnAndLineOfPosition(file, languageReport.range.end),
		},
	};
}
