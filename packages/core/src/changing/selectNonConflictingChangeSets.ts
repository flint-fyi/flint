import { CachedFactory } from "cached-factory";

import type {
	ChangeSet,
	FileChangeSet,
	ResolvedChangeSet,
} from "../types/changes.ts";
import { selectNonConflictingChanges } from "./selectNonConflictingChanges.ts";

/**
 * Selects the change sets that can be applied together in every file they change.
 * A change set rejected in any of its files is dropped from all of them,
 * which can free other change sets it was blocking.
 * @returns For each file with a selected change set,
 * its parts of the selected change sets with their patches sorted,
 * in the order `selectNonConflictingChanges` returns them.
 */
export function selectNonConflictingChangeSets(
	changeSets: ResolvedChangeSet[],
): Map<string, FileChangeSet[]> {
	const candidatesByFile = new CachedFactory<
		string,
		Map<ResolvedChangeSet, ChangeSet>
	>(() => new Map());

	for (const changeSet of changeSets) {
		for (const [filePath, { patches }] of changeSet) {
			candidatesByFile.get(filePath).set(changeSet, patches);
		}
	}

	const selectedByFile = new Map<string, Map<ResolvedChangeSet, ChangeSet>>();
	let filePathsToSelect = new Set(
		Array.from(candidatesByFile.entries(), ([filePath]) => filePath),
	);

	while (filePathsToSelect.size) {
		for (const filePath of filePathsToSelect) {
			selectedByFile.set(
				filePath,
				selectNonConflictingChanges(candidatesByFile.get(filePath)),
			);
		}

		const rejectedInAnyFile = new Set<ResolvedChangeSet>();

		for (const filePath of filePathsToSelect) {
			for (const changeSet of candidatesByFile.get(filePath).keys()) {
				if (
					changeSet.size > 1 &&
					changeSet
						.keys()
						.some((other) => !selectedByFile.get(other)?.has(changeSet))
				) {
					rejectedInAnyFile.add(changeSet);
				}
			}
		}

		filePathsToSelect = new Set();

		for (const changeSet of rejectedInAnyFile) {
			for (const filePath of changeSet.keys()) {
				candidatesByFile.get(filePath).delete(changeSet);
				filePathsToSelect.add(filePath);
			}
		}
	}

	return new Map(
		Array.from(selectedByFile)
			.filter(([, selected]) => selected.size)
			.map(([filePath, selected]) => [
				filePath,
				Array.from(selected, ([changeSet, patches]) => ({
					...changeSet.get(filePath),
					patches,
				})),
			]),
	);
}
