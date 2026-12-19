import ts from "typescript";

import {
	getColumnAndLineOfPosition,
	type LanguageReport,
	type LanguageReportKind,
	type SourceFileWithLineMapAndFileName,
} from "@flint.fyi/core";

export interface TSDiagnostic extends TSDiagnosticRelatedInformation {
	relatedInformation?: TSDiagnosticRelatedInformation[];
}
export interface TSDiagnosticRelatedInformation {
	code: number;
	file: SourceFileWithLineMapAndFileName | undefined;
	length: number | undefined;
	messageText: string | ts.DiagnosticMessageChain;
	start: number | undefined;
}

export function convertTypeScriptDiagnosticToLanguageReport(
	diagnostic: TSDiagnostic,
	currentDirectory: string,
	kind: LanguageReportKind,
): LanguageReport {
	return {
		code: `TS${diagnostic.code}`,
		kind,
		source: "typescript",
		text: [
			ts.flattenDiagnosticMessageText(diagnostic.messageText, "\n"),
			...(diagnostic.relatedInformation ?? []).map((related) =>
				formatRelatedInformation(related, currentDirectory),
			),
		].join("\n"),
		...(diagnostic.file !== undefined &&
			diagnostic.start !== undefined && {
				range: {
					begin: diagnostic.start,
					end: diagnostic.start + (diagnostic.length ?? 0),
				},
			}),
	};
}

function formatRelatedInformation(
	{ file, messageText, start }: TSDiagnosticRelatedInformation,
	currentDirectory: string,
): string {
	const message = ts.flattenDiagnosticMessageText(messageText, "\n");
	if (file === undefined || start === undefined) {
		return `  ${message}`;
	}

	const { column, line } = getColumnAndLineOfPosition(file, start);
	const fileName = file.fileName.slice(
		file.fileName.startsWith("./") ? 2 : currentDirectory.length + 1,
	);

	return `  ${fileName}:${line + 1}:${column + 1} - ${message}`;
}
