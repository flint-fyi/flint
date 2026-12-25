import type { ChangeSet, FileChange } from "../types/changes.ts";

/**
 * Selects the change sets for one file that can be applied together.
 * Empty change sets are always selected, as they cannot conflict.
 * @returns The selected change sets by key, each with its changes sorted:
 * empty change sets first, then the rest from the start of the text to its end.
 */
export function selectNonConflictingChanges<Key>(
	changeSets: Map<Key, ChangeSet>,
): Map<Key, ChangeSet> {
	const selected = new Map<Key, ChangeSet>();
	const orderedChangeSets: [Key, [FileChange, ...FileChange[]]][] = [];

	for (const [key, changes] of changeSets) {
		if (!changes.length) {
			selected.set(key, changes);
			continue;
		}

		const sorted = changes.toSorted(compareChanges);

		if (isChangeSetWithoutOverlaps(sorted)) {
			orderedChangeSets.push([key, sorted]);
		}
	}

	orderedChangeSets.sort((a, b) => compareChanges(a[1][0], b[1][0]));

	let lastEnd = -Infinity;

	for (const [key, changeSet] of orderedChangeSets) {
		if (changeSet[0].range.begin <= lastEnd) {
			continue;
		}

		selected.set(key, changeSet);

		for (const change of changeSet) {
			lastEnd = change.range.end;
		}
	}

	return selected;
}

function compareChanges(a: FileChange, b: FileChange): number {
	return a.range.begin - b.range.begin || a.range.end - b.range.end;
}

function isChangeSetWithoutOverlaps(
	changes: ChangeSet,
): changes is [FileChange, ...FileChange[]] {
	if (!changes.length) {
		return false;
	}

	let previousEnd = -Infinity;

	for (const change of changes) {
		if (change.range.begin < previousEnd) {
			return false;
		}

		previousEnd = change.range.end;
	}

	return true;
}
