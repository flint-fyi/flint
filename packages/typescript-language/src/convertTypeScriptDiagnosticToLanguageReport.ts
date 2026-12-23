// Adapted from: https://github.com/ArnaudBarre/tsl/blob/742a6f1a956705239f2149f856b1f572ade79919/src/formatDiagnostic.ts
// ...which notes:
// Adapted from: https://github.com/microsoft/TypeScript/blob/78c16795cdee70b9d9f0f248b6dbb6ba50994a59/src/compiler/program.ts#L680-L811

/* eslint-disable @typescript-eslint/no-non-null-assertion */

import ts from "typescript";

import {
	getColumnAndLineOfPosition,
	getPositionOfColumnAndLine,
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
		text: formatReport(diagnostic, currentDirectory),
		...(diagnostic.file !== undefined &&
			diagnostic.start !== undefined && {
				range: {
					begin: diagnostic.start,
					end: diagnostic.start + (diagnostic.length ?? 0),
				},
			}),
	};
}

function color(text: string, formatStyle: string) {
	return formatStyle + text + resetEscapeSequence;
}

function formatReport(diagnostic: TSDiagnostic, currentDirectory: string) {
	let output = "";

	if (diagnostic.file !== undefined) {
		output += formatLocation(
			diagnostic.file,
			diagnostic.start!,
			currentDirectory,
		);
		output += " - ";
	}
	output += color(`TS${diagnostic.code}`, COLOR.Grey);
	output += ": ";
	output += ts.flattenDiagnosticMessageText(diagnostic.messageText, "\n");
	if (diagnostic.file !== undefined) {
		output += "\n";
		output += formatCodeSpan(
			diagnostic.file,
			diagnostic.start!,
			diagnostic.length!,
			"",
			COLOR.Red,
		);
	}
	if (diagnostic.relatedInformation) {
		output += "\n";
		for (const {
			file,
			length,
			messageText,
			start,
		} of diagnostic.relatedInformation) {
			const indent = "  ";
			if (file) {
				output += "\n";
				output += " " + formatLocation(file, start!, currentDirectory);
				output += formatCodeSpan(file, start!, length!, indent, COLOR.Cyan);
			}
			output += "\n";
			output += indent + ts.flattenDiagnosticMessageText(messageText, "\n");
		}
	}

	return output;
}

const gutterStyleSequence = "\u{1B}[7m";
const ellipsis = "...";
const gutterSeparator = " ";
const resetEscapeSequence = "\u{1B}[0m";
const COLOR = {
	Blue: "\u{1B}[94m",
	Cyan: "\u{1B}[96m",
	Grey: "\u{1B}[90m",
	Red: "\u{1B}[91m",
	Yellow: "\u{1B}[93m",
};

function displayFilename(name: string, currentDirectory: string) {
	if (name.startsWith("./")) {
		return name.slice(2);
	}
	return name.slice(currentDirectory.length + 1);
}

function formatCodeSpan(
	file: SourceFileWithLineMapAndFileName,
	start: number,
	length: number,
	indent: string,
	squiggleColor: string,
) {
	const { column: firstLineChar, line: firstLine } = getColumnAndLineOfPosition(
		file,
		start,
	);
	const { column: lastLineChar, line: lastLine } = getColumnAndLineOfPosition(
		file,
		start + length,
	);
	const lastLineInFile = getColumnAndLineOfPosition(
		file,
		file.text.length,
	).line;
	const hasMoreThanFiveLines = lastLine - firstLine >= 4;
	// eslint-disable-next-line @typescript-eslint/restrict-plus-operands
	let gutterWidth = (lastLine + 1 + "").length;
	if (hasMoreThanFiveLines) {
		gutterWidth = Math.max(ellipsis.length, gutterWidth);
	}
	let context = "";
	for (let i = firstLine; i <= lastLine; i++) {
		context += "\n";
		if (hasMoreThanFiveLines && firstLine + 1 < i && i < lastLine - 1) {
			context +=
				indent +
				color(ellipsis.padStart(gutterWidth), gutterStyleSequence) +
				gutterSeparator +
				"\n";
			i = lastLine - 1;
		}
		const lineStart = getPositionOfColumnAndLine(file, { column: 0, line: i });
		const lineEnd =
			i < lastLineInFile
				? getPositionOfColumnAndLine(file, { column: 0, line: i + 1 })
				: file.text.length;
		let lineContent = file.text.slice(lineStart, lineEnd);
		lineContent = lineContent.trimEnd();
		lineContent = lineContent.replaceAll("\t", " ");
		context +=
			indent +
			// eslint-disable-next-line @typescript-eslint/restrict-plus-operands
			color((i + 1 + "").padStart(gutterWidth), gutterStyleSequence) +
			gutterSeparator;
		context += lineContent + "\n";
		context +=
			indent +
			color("".padStart(gutterWidth), gutterStyleSequence) +
			gutterSeparator;
		context += squiggleColor;
		if (i === firstLine) {
			const lastCharForLine = i === lastLine ? lastLineChar : undefined;
			context += lineContent.slice(0, firstLineChar).replaceAll(/\S/g, " ");
			context += lineContent
				.slice(firstLineChar, lastCharForLine)
				.replaceAll(/./g, "~");
		} else if (i === lastLine) {
			context += lineContent.slice(0, lastLineChar).replaceAll(/./g, "~");
		} else {
			context += lineContent.replaceAll(/./g, "~");
		}
		context += resetEscapeSequence;
	}
	return context;
}

function formatLocation(
	file: SourceFileWithLineMapAndFileName,
	start: number,
	currentDirectory: string,
): string {
	const { column, line } = getColumnAndLineOfPosition(file, start);
	const relativeFileName = displayFilename(file.fileName, currentDirectory);
	let output = "";
	output += color(relativeFileName, COLOR.Cyan);
	output += ":";
	output += color(String(line + 1), COLOR.Yellow);
	output += ":";
	output += color(String(column + 1), COLOR.Yellow);
	return output;
}
