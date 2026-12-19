import { formatReport, hasFix } from "@flint.fyi/core";

import { presentHeader } from "./shared/header.ts";
import {
	normalizeLanguageReport,
	type PresentableReport,
} from "./shared/normalizeLanguageReport.ts";
import { presentSummary } from "./shared/summary.ts";
import type { PresenterFactory, PresenterVirtualFile } from "./types.ts";

export const githubPresenterFactory: PresenterFactory = {
	about: {
		name: "github",
	},
	initialize(context) {
		const counts = { all: 0, files: 0, fixable: 0 };

		return {
			header: Array.from(presentHeader(context)),
			*renderFile({ file, languageReports, reports }) {
				counts.all += reports.length + languageReports.length;
				counts.files += 1;
				counts.fixable += reports.filter(hasFix).length;

				for (const report of reports) {
					yield formatAnnotation(file, {
						id: report.about.id,
						message: formatReport(report.data, report.message.primary),
						range: report.range,
					});
					yield "\n";
				}

				for (const languageReport of languageReports) {
					yield formatAnnotation(
						file,
						normalizeLanguageReport(file, languageReport),
					);
					yield "\n";
				}
			},
			*summarize(summaryContext) {
				yield* presentSummary(counts, summaryContext);
			},
		};
	},
};

function escapeData(value: string) {
	return value
		.replaceAll("%", "%25")
		.replaceAll("\r", "%0D")
		.replaceAll("\n", "%0A");
}

function escapeProperty(value: string) {
	return escapeData(value).replaceAll(",", "%2C").replaceAll(":", "%3A");
}

function formatAnnotation(
	file: PresenterVirtualFile,
	{ id, message, range }: PresentableReport,
) {
	const properties = [`file=${escapeProperty(file.filePath)}`];
	let location = file.filePath;

	if (range) {
		const { begin, end } = range;
		properties.push(`line=${begin.line + 1}`);
		if (begin.line === end.line) {
			properties.push(`col=${begin.column + 1}`, `endColumn=${end.column + 1}`);
		}
		properties.push(`endLine=${end.line + 1}`);
		location += `:${begin.line + 1}:${begin.column + 1}`;
	}

	properties.push(`title=${escapeProperty(id)}`);

	return `::error ${properties.join(",")}::${escapeData(`${id}: ${message} [${location}]`)}`;
}
