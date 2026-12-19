import { relative } from "pathe";

import { nullThrows } from "@flint.fyi/utils";

import type { RendererFactory } from "./types.ts";

export const singleRendererFactory: RendererFactory = {
	about: {
		name: "single",
	},
	initialize(host, presenter) {
		return {
			announce() {
				for (const line of presenter.header) {
					console.log(line);
				}
			},
			async render({ duration, formattingResults, lintResults }) {
				const fileContexts = await Promise.all(
					lintResults.allFileResults
						.entries()
						.filter(
							([, fileResults]) =>
								fileResults.reports.length ||
								fileResults.languageReports.length,
						)
						.map(async ([filePath, fileResults]) => {
							// TODO: Can we re-use the sourcefile representation?
							const sourceFileText = nullThrows(
								await host.readFile(filePath),
								"Expected reported file to exist.",
							);
							return {
								file: {
									filePath: relative(
										host.getRepositoryRoot() ?? host.getCurrentDirectory(),
										filePath,
									),
									text: sourceFileText,
								},
								languageReports: fileResults.languageReports,
								reports: fileResults.reports,
							};
						}),
				);

				for (const context of fileContexts) {
					if (!context.reports.length) {
						continue;
					}

					const body = presenter.renderFile(context);

					for (const line of await Array.fromAsync(body)) {
						process.stdout.write(line);
					}
				}

				const summary = presenter.summarize({
					duration,
					formattingResults,
					languageReportFiles: fileContexts.filter(
						(context) => context.languageReports.length,
					),
					lintResults,
				});

				for (const line of await Array.fromAsync(summary)) {
					process.stdout.write(line);
				}
			},
		};
	},
};
