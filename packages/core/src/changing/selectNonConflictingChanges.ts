import type { ChangeSet, FileChange } from "../types/changes.ts";

export function selectNonConflictingChanges(
	changeSets: readonly ChangeSet[],
): FileChange[] {
	const orderedChangeSets = changeSets
		.map((changes) => changes.toSorted(compareChanges))
		.filter(isChangeSetWithoutOverlaps)
		.toSorted((a, b) => compareChanges(a[0], b[0]));
	const selected: FileChange[] = [];
	let lastEnd = -Infinity;

	for (const changeSet of orderedChangeSets) {
		if (changeSet[0].range.begin <= lastEnd) {
			continue;
		}

		for (const change of changeSet) {
			selected.push(change);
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
