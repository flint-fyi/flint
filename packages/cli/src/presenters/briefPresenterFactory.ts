import { styleText } from "node:util";

import { textTable } from "text-table-fast";

import { formatReport, hasFix } from "@flint.fyi/core";

import { formatUrl } from "../formatUrl.ts";
import { presentHeader } from "./shared/header.ts";
import {
	compareReportPositions,
	normalizeLanguageReport,
	type PresentableReport,
} from "./shared/normalizeLanguageReport.ts";
import { presentSummary } from "./shared/summary.ts";
import type { PresenterFactory } from "./types.ts";

export const briefPresenterFactory: PresenterFactory = {
	about: {
		name: "brief",
	},
	initialize(initializeContext) {
		const counts = { all: 0, files: 0, fixable: 0 };

		return {
			header: Array.from(presentHeader(initializeContext)),
			*renderFile({ file, languageReports, reports }) {
				counts.all += reports.length + languageReports.length;
				counts.files += 1;
				counts.fixable += reports.filter(hasFix).length;

				yield "\n";
				yield styleText("underline", file.filePath);
				yield "\n";

				yield textTable(
					[
						...reports.map((report): PresentableReport => ({
							id: report.about.id,
							message: formatReport(report.data, report.message.primary),
							range: report.range,
							url: report.about.url,
						})),
						...languageReports.map((languageReport) =>
							normalizeLanguageReport(file, languageReport),
						),
					]
						.toSorted(compareReportPositions)
						.map((row) => [
							styleText(
								"gray",
								row.range
									? `  ${row.range.begin.line + 1}:${row.range.begin.column + 1}`
									: "",
							),
							row.message,
							styleText(
								"yellow",
								row.url ? formatUrl(row.url, row.id) : row.id,
							),
							"\n",
						]),
				);

				yield "\n";
			},
			*summarize(summaryContext) {
				yield* presentSummary(counts, summaryContext);
			},
		};
	},
};
