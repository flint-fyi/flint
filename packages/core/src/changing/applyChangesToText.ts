import type { ChangeSet } from "../types/changes.ts";
import { selectNonConflictingChanges } from "./selectNonConflictingChanges.ts";

export function applyChangesToText(
	changeSets: ChangeSet[],
	text: string,
): string {
	return applySelectedChangesToText(
		selectNonConflictingChanges(new Map(changeSets.entries())).values(),
		text,
	);
}

/**
 * Applies change sets already chosen by `selectNonConflictingChanges`, in the order it returned them.
 */
export function applySelectedChangesToText(
	changeSets: Iterable<ChangeSet>,
	text: string,
): string {
	let updatedText = "";
	let position = 0;

	for (const changeSet of changeSets) {
		for (const change of changeSet) {
			updatedText += text.slice(position, change.range.begin) + change.text;
			position = change.range.end;
		}
	}

	return updatedText + text.slice(position);
}
