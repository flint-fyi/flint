import { stripVTControlCharacters } from "node:util";

import type { TextDocument } from "vscode-languageserver-textdocument";
import {
	DiagnosticSeverity,
	Range,
	type Diagnostic,
} from "vscode-languageserver/node.js";

import {
	formatReport,
	type FileReport,
	type FileResults,
	type LanguageReport,
} from "@flint.fyi/core";

export const FLINT_DIAGNOSTIC_SOURCE = "flint";

export function createReportRange(report: FileReport): Range {
	return Range.create(
		report.range.begin.line,
		report.range.begin.column,
		report.range.end.line,
		report.range.end.column,
	);
}

export function mapFileResultsToDiagnostics(
	fileResults: FileResults,
	document: TextDocument | undefined,
): Diagnostic[] {
	return [
		...fileResults.reports.map(mapReportToDiagnostic),
		...fileResults.languageReports.map((report) =>
			mapLanguageReportToDiagnostic(report, document),
		),
	];
}

function mapLanguageReportToDiagnostic(
	report: LanguageReport,
	document: TextDocument | undefined,
): Diagnostic {
	const range =
		report.range && document
			? Range.create(
					document.positionAt(report.range.begin),
					document.positionAt(report.range.end),
				)
			: Range.create(0, 0, 0, 0);

	return {
		...(report.code !== undefined && { code: report.code }),
		message: stripVTControlCharacters(report.text),
		range,
		severity: DiagnosticSeverity.Error,
		source: `${FLINT_DIAGNOSTIC_SOURCE}/${report.source ?? "language"}`,
	};
}

function mapReportToDiagnostic(report: FileReport): Diagnostic {
	return {
		...(report.about.url && {
			codeDescription: { href: report.about.url },
		}),
		code: report.about.id,
		message: formatReport(
			report.data,
			[report.message.primary, ...report.message.secondary].join(" "),
		),
		range: createReportRange(report),
		severity: DiagnosticSeverity.Warning,
		source: FLINT_DIAGNOSTIC_SOURCE,
	};
}
