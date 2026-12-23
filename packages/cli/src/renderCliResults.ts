import type { CacheFormatting, LinterHost, LintResults } from "@flint.fyi/core";

import type { FormatterRun } from "./formatting/runFormatter.ts";
import type { OptionsValues } from "./options.ts";
import type { Renderer } from "./renderers/types.ts";

export interface RenderCliResultsOptions {
	formatFilePaths?: Iterable<string> | undefined;
	ignoreCache: boolean;
	startTime: number;

	/**
	 * Called after formatting and before rendering, to write the cache.
	 */
	writeCache?: (formatting: CacheFormatting | undefined) => Promise<void>;
}

export async function renderCliResults(
	host: LinterHost,
	lintResults: LintResults,
	renderer: Renderer,
	values: OptionsValues,
	{
		formatFilePaths,
		ignoreCache,
		startTime,
		writeCache,
	}: RenderCliResultsOptions,
): Promise<0 | 1> {
	const skipFormatting = values["skip-formatting"] ?? false;

	let formatterRun: FormatterRun | undefined;
	if (!skipFormatting) {
		const { runFormatter } = await import("./formatting/runFormatter.ts");
		try {
			formatterRun = await runFormatter(
				host,
				lintResults,
				values.fix,
				formatFilePaths,
			);
		} catch (error) {
			// Still save the lint results.
			try {
				await writeCache?.(undefined);
			} catch {
				// Report the formatter's error over any from writing the cache.
			}
			throw error;
		}
	}

	await writeCache?.(formatterRun?.cache);

	const formattingResults = formatterRun?.results;

	const duration = performance.now() - startTime;

	await renderer.render({
		duration,
		formattingResults,
		ignoreCache,
		lintResults,
	});

	if (
		formattingResults?.failed.size ||
		(formattingResults?.dirty.size && !formattingResults.written)
	) {
		return 1;
	}

	for (const fileResults of lintResults.allFileResults.values()) {
		if (fileResults.languageReports.length || fileResults.reports.length) {
			return 1;
		}
	}

	return 0;
}
