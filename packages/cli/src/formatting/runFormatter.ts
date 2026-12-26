import { isDeepStrictEqual } from "node:util";

import { debugForFile } from "debug-for-file";
import { resolveFormatter } from "formatly";

import type {
	FormatterCacheStorage,
	FormattingResults,
	LinterHost,
	LintResultsMaybeWithChanges,
} from "@flint.fyi/core";

import { pluralize } from "../presenters/pluralize.ts";
import { collectFormatterConfigs } from "./collectFormatterConfigs.ts";

const log = debugForFile(import.meta.url);

export interface FormatterRun {
	/**
	 * What to record in the cache, if it changed.
	 */
	cache: FormatterCacheStorage | undefined;

	results: FormattingResults;
}

/**
 * Formats changed files and the given file paths, or else all linted files.
 * Without file paths, skips cached files the formatter needed no changes to last time,
 * if the formatter and its config files are unchanged.
 */
export async function runFormatter(
	host: LinterHost,
	lintResults: LintResultsMaybeWithChanges,
	fix: boolean | undefined,
	filePaths?: Iterable<string>,
): Promise<FormatterRun | undefined> {
	const configRoot = host.getRepositoryRoot() ?? host.getCurrentDirectory();
	const formatter = await resolveFormatter(configRoot);

	if (!formatter) {
		log("Skipping formatting: no formatter detected in %s", configRoot);
		return undefined;
	}

	const { cachedFormatter } = lintResults;
	const configs =
		filePaths === undefined
			? await collectFormatterConfigs(
					host,
					configRoot,
					formatter.testers.configFile,
					lintResults.allFilePaths,
				)
			: undefined;
	const allFilePaths = new Set([
		...(lintResults.changed ?? []),
		...(filePaths ?? lintResults.allFilePaths),
	]);
	const formatted = allFilePaths.intersection(
		cachedFormatter?.name === formatter.name &&
			isDeepStrictEqual(cachedFormatter.configs, configs)
			? cachedFormatter.formatted
			: new Set(),
	);
	const uncachedFilePaths = allFilePaths.difference(formatted);

	const formattingResults: FormattingResults = {
		clean: new Set(formatted),
		dirty: new Set<string>(),
		failed: new Map<string, string>(),
		written: !!fix,
	};

	log(
		"Running %s on %s, skipping %s cached as formatted",
		formatter.name,
		pluralize(uncachedFilePaths.size, "file"),
		pluralize(formatted.size, "file"),
	);

	await Promise.all(
		Array.from(uncachedFilePaths, async (filePath) => {
			// TODO: This duplicates the reading of files in languages themselves.
			const originalFileContent = await host.readFile(filePath);

			if (originalFileContent === undefined) {
				log("Skipping missing file: %s", filePath);
				return;
			}

			const result = await formatter.formatText({
				cwd: configRoot,
				filePath,
				text: originalFileContent,
			});

			if (result.unsupported) {
				formatted.add(filePath);
				log("Skipping file unsupported by formatter: %s", filePath);
				return;
			}

			if (result.error) {
				formattingResults.failed.set(
					filePath,
					result.error.message.split("\n", 1)[0] ?? "",
				);
				log("Failed to format file: %s: %s", filePath, result.error.message);
				return;
			}

			if (originalFileContent === result.formatted) {
				formatted.add(filePath);
				formattingResults.clean.add(filePath);
				log("No formatting changes for file: %s", filePath);
				return;
			}

			formattingResults.dirty.add(filePath);

			if (fix) {
				await host.writeFile(filePath, result.formatted);
			}

			log("Formatted file: %s", filePath);
		}),
	);

	log(
		"Found %s correctly formatted, %s incorrectly formatted, and %s unformattable",
		pluralize(formattingResults.clean.size, "file"),
		pluralize(formattingResults.dirty.size, "file"),
		pluralize(formattingResults.failed.size, "file"),
	);

	const cache = configs && { configs, formatted, name: formatter.name };

	return {
		cache: isDeepStrictEqual(cache, cachedFormatter) ? undefined : cache,
		results: formattingResults,
	};
}
