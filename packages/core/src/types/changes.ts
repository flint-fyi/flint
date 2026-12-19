import type { CharacterReportRange } from "./ranges.ts";

export type Change = Fix | Suggestion;

export interface ChangeBase {
	/**
	 * User-facing identifier allowing the change to be referenced.
	 */
	readonly id: string;
}

export interface ResolvedChange extends FileChange {
	filePath: string;
}

/**
 * Base data for a text change to a file.
 */
export interface FileChange {
	/**
	 * Range of text in the file to be updated.
	 */
	readonly range: CharacterReportRange;

	/**
	 * New value for the text in the range.
	 */
	readonly text: string;
}

/**
 * Text changes to a file that are applied together or not at all.
 */
export type ChangeSet = readonly FileChange[];

/**
 * A "fix" (direct text change) to be made to a file.
 */
export type Fix = FileChange;

/**
 * A "suggestion" (potentially unsafe text change) to be made to file(s).
 */
export type Suggestion = SuggestionForFile | SuggestionForFiles;

/**
 * A suggestion that applies to one or more separate files.
 */
export interface SuggestionForFiles extends ChangeBase {
	files: Partial<Record<string, readonly FileChange[]>>;
}

/**
 * A suggestion that applies to the file being linted.
 */
export type SuggestionForFile = ChangeBase & FileChange;
