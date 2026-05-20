import type { FileChange, FileChangeset } from "../types/changes.ts";

type PatchSet = [FileChange, ...FileChange[]];

export function selectNonConflictingChanges(
	changeSets: FileChangeset[],
): FileChangeset {
	const orderedChangeSets = changeSets
		.map((changes) => {
			if (!changes.patches) {
				return changes;
			}

			changes.patches.sort(compareChanges);

			return changes;
		})
		.filter(isChangeSetWithoutOverlaps)
		.toSorted((a, b) => compareChanges(a.patches[0], b.patches[0]));
	const selected: FileChange[] = [];
	let lastEnd = -Infinity;

	for (const changeSet of orderedChangeSets) {
		if (changeSet.patches[0].range.begin <= lastEnd) {
			continue;
		}

		for (const change of changeSet.patches) {
			selected.push(change);
			lastEnd = change.range.end;
		}
	}

	return { patches: selected };
}

function compareChanges(a: FileChange, b: FileChange): number {
	return a.range.begin - b.range.begin || a.range.end - b.range.end;
}

function isChangeSetWithoutOverlaps(
	changes: FileChangeset,
): changes is FileChangeset & { patches: PatchSet } {
	const patches = changes.patches;

	if (!patches?.length) {
		return false;
	}

	let previousEnd = -Infinity;

	for (const patch of patches) {
		if (patch.range.begin < previousEnd) {
			return false;
		}

		previousEnd = patch.range.end;
	}

	return true;
}
