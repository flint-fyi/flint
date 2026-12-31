import type { FileChange } from "./changes.ts";
import type { NormalizedReportRangeObject } from "./reports.ts";

export interface CommentDirective {
	range: NormalizedReportRangeObject;
	selections: string[];
	type: CommentDirectiveType;
}

export type CommentDirectiveType =
	"disable-file" | CommentDirectiveTypeWithinFile;

export type CommentDirectiveTypeWithinFile =
	"disable-lines-begin" | "disable-lines-end" | "disable-next-line";

export interface CommentDirectiveWithinFile extends CommentDirective {
	type: CommentDirectiveTypeWithinFile;
}

/** Alternative edits against the original source. Apply only one at a time. */
export interface DisableDirectiveChanges {
	file?: FileChange;
	/** Targets the report's start line. Reports anchored to the start of the file may remain. */
	nextLine?: FileChange;
}

export interface DisableDirectiveCreator {
	createFileChange: (ruleId: string) => FileChange | undefined;
	/** The report line is zero-based. */
	createNextLineChange: (
		line: number,
		ruleId: string,
	) => FileChange | undefined;
}
