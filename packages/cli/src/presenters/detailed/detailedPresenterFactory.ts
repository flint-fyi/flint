import { styleText } from "node:util";

import stringWidth from "string-width";

import { hasFix } from "@flint.fyi/core";

import { presentHeader } from "../shared/header.ts";
import {
	compareReportPositions,
	normalizeLanguageReport,
} from "../shared/normalizeLanguageReport.ts";
import { presentSummary } from "../shared/summary.ts";
import type { PresenterFactory } from "../types.ts";
import { ColorCodes, indenter } from "./constants.ts";
import {
	createDetailedLanguageReport,
	createDetailedReport,
} from "./createDetailedReport.ts";
import { wrapIfNeeded } from "./wrapIfNeeded.ts";

export const detailedPresenterFactory: PresenterFactory = {
	about: {
		name: "detailed",
	},
	initialize(context) {
		const counts = { all: 0, files: 0, fixable: 0 };

		return {
			header: Array.from(presentHeader(context)),
			async *renderFile({ file, languageReports, reports }) {
				counts.all += reports.length + languageReports.length;
				counts.files += 1;
				counts.fixable += reports.filter(hasFix).length;

				const width = Math.max(
					1,
					(process.stdout.columns || 80) - stringWidth(indenter),
				);

				yield styleText("gray", "╭");
				yield styleText(ColorCodes.filePathPrefix, "./");
				yield* wrapIfNeeded(
					(text) => styleText("bold", styleText(ColorCodes.filePath, text)),
					file.filePath,
					width,
				);

				const entries = [
					...reports.map((report) => ({
						messages: [
							report.message.primary,
							...report.message.suggestions,
							...report.message.secondary,
						],
						range: report.range,
						render: () => createDetailedReport(report, file.text, width),
					})),
					...languageReports.map((languageReport) => {
						const report = normalizeLanguageReport(file, languageReport);
						return {
							messages: [report.message],
							range: report.range,
							render: () =>
								createDetailedLanguageReport(report, file.text, width),
						};
					}),
				].toSorted(compareReportPositions);

				let widest = 16;

				for (const { messages, render } of entries) {
					yield `\n${indenter}\n`;
					yield* render();

					widest = Math.max(
						widest,
						...messages.map((message) => message.length + 3),
					);
				}

				yield `\n${indenter}\n`;
				yield styleText("gray", `╰${"─".repeat(Math.min(widest, width))}`);
				yield "\n";
			},
			*summarize(summaryContext) {
				yield* presentSummary(counts, summaryContext);
			},
		};
	},
};
