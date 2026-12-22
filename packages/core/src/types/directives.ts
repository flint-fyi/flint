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

export interface DisableDirectiveChanges {
	/**
	 * Disables the selection in the whole file, with `flint-disable-file`.
	 */
	file?: FileChange;

	/**
	 * Disables the selection on the requested line, with `flint-disable-next-line`.
	 */
	nextLine?: FileChange;
}

export interface DisableDirectiveRequest {
	filePath: string;

	/**
	 * Zero-based line to disable the selection on.
	 */
	line: number;

	/**
	 * What to disable, such as `"ts/anyReturns"`.
	 */
	selection: string;

	sourceText: string;
}
