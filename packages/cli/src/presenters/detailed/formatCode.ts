import { styleText } from "node:util";

import * as shikiCli from "@shikijs/cli";

import type { NormalizedReportRangeObject } from "@flint.fyi/core";
import { nullThrows } from "@flint.fyi/utils";

import { ColorCodes, indenter } from "./constants.ts";

export async function formatCode(
	{ begin, end }: NormalizedReportRangeObject,
	sourceFileText: string,
): Promise<string> {
	const sourceFileLines = sourceFileText.split("\n");
	const sourceLines = sourceFileLines.slice(begin.line, end.line + 1);
	const source = sourceLines.join("\n");

	const highlighted = (
		await shikiCli.codeToANSI(source, "typescript", "nord")
	).trim();

	const highlightedLines = highlighted.split("\n");

	const gutter = `${end.line + 1}:${Math.max(end.column, begin.column) + 1}`;
	const gutterWidth = `${gutter} │ `.length;

	const output: string[] = [];

	for (let i = begin.line; i <= end.line; i++) {
		const sourceLine = nullThrows(
			sourceLines[i - begin.line],
			"Line is expected to be present by the loop condition",
		);

		if (sourceLine.trim() === "") {
			continue;
		}

		const highlightedLine = nullThrows(
			highlightedLines[i - begin.line],
			"Highlighted line is expected to be present by the loop condition",
		);

		const lineNumber = `${i + 1}:${begin.column + 1}`;

		const prevLineIndent = /^[\t ]*/.exec(sourceLine)?.[0] ?? "";

		output.push(
			[
				indenter,
				styleText(
					ColorCodes.codeLineNumbers,
					`${lineNumber} `.padStart(gutterWidth - 2),
				),
				styleText("gray", "│ "),
				highlightedLine,
			].join(""),
		);

		const indent =
			i === begin.line
				? prevLineIndent.padEnd(begin.column, " ")
				: prevLineIndent;

		const squiggleEnd = i === end.line ? end.column : sourceLine.length;

		output.push(
			[
				indenter,
				styleText("gray", "│ ".padStart(gutterWidth)),
				styleText(
					ColorCodes.codeWarningUnderline,
					indent.padEnd(squiggleEnd, "~"),
				),
			].join(""),
		);
	}

	return output.join("\n");
}
