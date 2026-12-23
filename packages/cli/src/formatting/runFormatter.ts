import { debugForFile } from "debug-for-file";
import { resolveFormatter } from "formatly";

import type {
	FormattingResults,
	LinterHost,
	LintResultsMaybeWithChanges,
} from "@flint.fyi/core";

import { pluralize } from "../presenters/pluralize.ts";

const log = debugForFile(import.meta.url);

export async function runFormatter(
	host: LinterHost,
	lintResults: LintResultsMaybeWithChanges,
	fix: boolean | undefined,
	filePaths?: Iterable<string>,
): Promise<FormattingResults | undefined> {
	const configRoot = host.getRepositoryRoot() ?? host.getCurrentDirectory();
	const formatter = await resolveFormatter(configRoot);

	if (!formatter) {
		log("Skipping formatting: no formatter detected in %s", configRoot);
		return undefined;
	}

	const allFilePaths = new Set([
		...(lintResults.changed ?? []),
		...(filePaths ?? lintResults.allFilePaths),
	]);
	log("Running %s on %s", formatter.name, pluralize(allFilePaths.size, "file"));

	const formattingResults: FormattingResults = {
		clean: new Set<string>(),
		dirty: new Set<string>(),
		failed: new Map<string, string>(),
		written: !!fix,
	};

	await Promise.all(
		Array.from(allFilePaths, async (filePath) => {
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

	return formattingResults;
}
