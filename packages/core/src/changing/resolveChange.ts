import type { Change, ResolvedChangeSet } from "../types/changes.ts";
import { isSuggestionForFiles } from "../utils/predicates.ts";

export function resolveChange(
	change: Change,
	sourceFilePath: string,
): ResolvedChangeSet {
	if (!isSuggestionForFiles(change)) {
		return new Map([[sourceFilePath, { patches: [change] }]]);
	}

	return new Map(
		Object.entries(change.files).map(([filePath, patches = []]) => [
			filePath,
			{ patches },
		]),
	);
}
