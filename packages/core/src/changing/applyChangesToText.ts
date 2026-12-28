import type { ChangeSet } from "../types/changes.ts";
import { selectNonConflictingChanges } from "./selectNonConflictingChanges.ts";

export function applyChangesToText(
	changeSets: readonly ChangeSet[],
	text: string,
): string {
	let updatedText = "";
	let position = 0;

	for (const change of selectNonConflictingChanges(changeSets)) {
		updatedText += text.slice(position, change.range.begin) + change.text;
		position = change.range.end;
	}

	return updatedText + text.slice(position);
}
