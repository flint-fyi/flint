import { parse, YAMLSyntaxError } from "yaml-unist-parser";

import {
	createCommentDirectiveChanges,
	type DisableDirectiveChanges,
	type DisableDirectiveRequest,
} from "@flint.fyi/core";

export function createYamlDisableDirectiveChanges(
	request: DisableDirectiveRequest,
): DisableDirectiveChanges {
	return createCommentDirectiveChanges(request, {
		begin: "#",
		canInsertAbove,
		getCommentOffsets,
		getFileDirectiveOffset,
	});
}

function canInsertAbove(sourceText: string, line: number): boolean {
	return line > 0 || !sourceText.startsWith("#!");
}

function getCommentOffsets(sourceText: string): Set<number> {
	try {
		return new Set(
			parse(sourceText).comments.map(
				(comment) => comment.position.start.offset,
			),
		);
	} catch (error) {
		if (error instanceof YAMLSyntaxError) {
			return new Set();
		}

		throw error;
	}
}

function getFileDirectiveOffset(sourceText: string): number | undefined {
	if (!sourceText.startsWith("#!")) {
		return 0;
	}

	const lineBreakIndex = sourceText.indexOf("\n");

	return lineBreakIndex === -1 ? undefined : lineBreakIndex + 1;
}
