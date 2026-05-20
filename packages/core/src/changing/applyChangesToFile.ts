import { debugForFile } from "debug-for-file";

import { nullThrows } from "@flint.fyi/utils";

import type { FileChangeset } from "../types/changes.ts";
import type { LinterHost } from "../types/host.ts";
import { applyChangesToText } from "./applyChangesToText.ts";

const log = debugForFile(import.meta.url);

export async function applyChangesToFile(
	host: LinterHost,
	absoluteFilePath: string,
	changeSets: FileChangeset[],
): Promise<void> {
	log(
		"Collecting %d change sets to apply to file: %s",
		changeSets.length,
		absoluteFilePath,
	);

	const fileContent = await host.readFile(absoluteFilePath);
	const { newPath, updatedFileContent } = applyChangesToText(
		changeSets,
		nullThrows(fileContent, "Expected linted file to exist."),
	);

	if (updatedFileContent !== undefined) {
		log(
			"Writing %d change sets to file: %s",
			changeSets.length,
			absoluteFilePath,
		);

		await host.writeFile(absoluteFilePath, updatedFileContent);
	}

	if (newPath !== undefined) {
		log("Renaming file %s to %s", absoluteFilePath, newPath);
		await host.renameFile(absoluteFilePath, newPath);
	}

	log("Wrote changes to file: %s", absoluteFilePath);
}
