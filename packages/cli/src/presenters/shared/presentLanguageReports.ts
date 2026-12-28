import { styleText } from "node:util";

import { getColumnAndLineOfPosition } from "@flint.fyi/core";

import { pluralize } from "../pluralize.ts";
import type { PresenterLanguageReportsFile } from "../types.ts";
import { formatCodeFrame } from "./formatCodeFrame.ts";

export function* presentLanguageReports(
	languageReportFiles: PresenterLanguageReportsFile[],
): Generator<string, void, void> {
	const count = languageReportFiles.reduce(
		(sum, { languageReports }) => sum + languageReports.length,
		0,
	);
	if (!count) {
		return;
	}

	yield "\n";
	yield styleText(
		"yellow",
		`⚠️  Additionally found ${pluralize(count, "language report")}:`,
	);
	yield "\n\n";

	for (const { file, languageReports } of languageReportFiles) {
		for (const languageReport of languageReports) {
			yield styleText("cyan", file.filePath);

			if (languageReport.range) {
				const { column, line } = getColumnAndLineOfPosition(
					file,
					languageReport.range.begin,
				);
				yield ":";
				yield styleText("yellow", `${line + 1}:${column + 1}`);
			}

			yield " - ";
			if (languageReport.code) {
				yield styleText("gray", languageReport.code);
				yield ": ";
			}
			yield languageReport.text;
			yield "\n";

			if (languageReport.range) {
				yield formatCodeFrame(file, languageReport.range);
				yield "\n";
			}
		}
	}

	yield "\n";
}
