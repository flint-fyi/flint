export interface FormattingResults {
	clean: Set<string>;
	dirty: Set<string>;

	/**
	 * Files the formatter could not process, mapped to its error message.
	 */
	failed: Map<string, string>;

	/**
	 * Whether cleaned versions of files were written to disk.
	 */
	written: boolean;
}
