import type { FileChangeset } from "../types/changes.ts";
import { selectNonConflictingChanges } from "./selectNonConflictingChanges.ts";

export function applyChangesToText(
	changeSets: FileChangeset[],
	text: string,
): { newPath: string | undefined; updatedFileContent: string | undefined } {
	let updatedText = "";
	let position = 0;

	const { newPath, patches } = selectNonConflictingChanges(changeSets);

	if (patches !== undefined) {
		for (const patch of patches) {
			updatedText += text.slice(position, patch.range.begin) + patch.text;
			position = patch.range.end;
		}
	}

	return { newPath, updatedFileContent: updatedText + text.slice(position) };
}
