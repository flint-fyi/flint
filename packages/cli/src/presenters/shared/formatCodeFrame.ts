// Adapted from: https://github.com/ArnaudBarre/tsl/blob/742a6f1a956705239f2149f856b1f572ade79919/src/formatDiagnostic.ts
// ...which notes:
// Adapted from: https://github.com/microsoft/TypeScript/blob/78c16795cdee70b9d9f0f248b6dbb6ba50994a59/src/compiler/program.ts#L680-L811

import { styleText } from "node:util";

import {
	getColumnAndLineOfPosition,
	getPositionOfColumnAndLine,
	type CharacterReportRange,
	type SourceFileWithLineMap,
} from "@flint.fyi/core";

const ellipsis = "...";

export function formatCodeFrame(
	file: SourceFileWithLineMap,
	{ begin, end }: CharacterReportRange,
): string {
	const { column: firstLineColumn, line: firstLine } =
		getColumnAndLineOfPosition(file, begin);
	const { column: lastLineColumn, line: lastLine } = getColumnAndLineOfPosition(
		file,
		end,
	);
	const lastLineInFile = getColumnAndLineOfPosition(
		file,
		file.text.length,
	).line;
	const hasMoreThanFiveLines = lastLine - firstLine >= 4;
	const gutterWidth = Math.max(
		String(lastLine + 1).length,
		hasMoreThanFiveLines ? ellipsis.length : 0,
	);
	const gutter = (text: string): string =>
		`${styleText("inverse", text.padStart(gutterWidth))} `;

	let output = "";

	for (let line = firstLine; line <= lastLine; line++) {
		output += "\n";

		if (hasMoreThanFiveLines && firstLine + 1 < line && line < lastLine - 1) {
			output += `${gutter(ellipsis)}\n`;
			line = lastLine - 1;
		}

		const lineStart = getPositionOfColumnAndLine(file, { column: 0, line });
		const lineEnd =
			line < lastLineInFile
				? getPositionOfColumnAndLine(file, { column: 0, line: line + 1 })
				: file.text.length;
		const lineContent = file.text
			.slice(lineStart, lineEnd)
			.trimEnd()
			.replaceAll("\t", " ");

		output += `${gutter(String(line + 1))}${lineContent}\n${gutter("")}`;

		if (line === firstLine) {
			output += lineContent
				.slice(0, firstLineColumn)
				.replaceAll(/\S/g, " ")
				.padEnd(firstLineColumn);
			output += styleText(
				"redBright",
				lineContent
					.slice(
						firstLineColumn,
						line === lastLine ? lastLineColumn : undefined,
					)
					.replaceAll(/./g, "~") || "~",
			);
		} else {
			output += styleText(
				"redBright",
				lineContent
					.slice(0, line === lastLine ? lastLineColumn : undefined)
					.replaceAll(/./g, "~"),
			);
		}
	}

	return output;
}
