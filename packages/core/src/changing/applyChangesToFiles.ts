import { debugForFile } from "debug-for-file";

import { nullThrows } from "@flint.fyi/utils";

import type { LinterHost } from "../index.ts";
import type { FinalizedFileResults } from "../running/finalizeFileResults.ts";
import { applySelectedChangesToText } from "./applyChangesToText.ts";
import { readFileIfUnmodified } from "./readFileIfUnmodified.ts";
import { resolveChangeSets } from "./resolveChangeSets.ts";
import { selectNonConflictingChangeSets } from "./selectNonConflictingChangeSets.ts";

const log = debugForFile(import.meta.url);

/**
 * Applies fixes and requested suggestions from lint results to files on disk.
 * Each fix or suggestion is applied to all the files it changes or to none of them.
 * Files modified since they were linted are left unchanged,
 * along with any fix or suggestion that would change them.
 * @returns Paths of the files that were written.
 */
export async function applyChangesToFiles(
	host: LinterHost,
	filesResults: Map<string, FinalizedFileResults>,
	requestedSuggestions: Set<string>,
): Promise<string[]> {
	log("Resolving changes from results.");

	const changeSets = resolveChangeSets(filesResults, requestedSuggestions);

	log("Resolved %d change sets from results.", changeSets.length);

	const fileContents = new Map(
		await Promise.all(
			Array.from(
				new Set(
					changeSets.flatMap((changeSet) => Array.from(changeSet.keys())),
				),
				async (absoluteFilePath) => {
					const fileContent = await readFileIfUnmodified(
						host,
						absoluteFilePath,
						filesResults.get(absoluteFilePath),
					);

					if (fileContent === undefined) {
						log(
							"Skipping changes to file modified since linting: %s",
							absoluteFilePath,
						);
					}

					return [absoluteFilePath, fileContent] as const;
				},
			),
		),
	);

	const changeSetsByFile = selectNonConflictingChangeSets(
		changeSets.filter((changeSet) =>
			changeSet
				.keys()
				.every(
					(absoluteFilePath) =>
						fileContents.get(absoluteFilePath) !== undefined,
				),
		),
	);

	const changeSetsToWrite = Array.from(changeSetsByFile).filter(
		([, fileChangeSets]) =>
			fileChangeSets.some(({ patches }) => patches.length),
	);

	await Promise.all(
		changeSetsToWrite.map(async ([absoluteFilePath, fileChangeSets]) => {
			log(
				"Writing %d change sets to file: %s",
				fileChangeSets.length,
				absoluteFilePath,
			);

			await host.writeFile(
				absoluteFilePath,
				applySelectedChangesToText(
					fileChangeSets.map(({ patches }) => patches),
					nullThrows(
						fileContents.get(absoluteFilePath),
						"Expected unmodified file contents to be read.",
					),
				),
			);
		}),
	);

	log("Finished applying changes.");

	return changeSetsToWrite.map(([absoluteFilePath]) => absoluteFilePath);
}
