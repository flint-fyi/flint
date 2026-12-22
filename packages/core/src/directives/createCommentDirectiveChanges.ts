import { applyChangesToText } from "../changing/applyChangesToText.ts";
import type { FileChange } from "../types/changes.ts";
import type {
	CommentDirectiveType,
	DisableDirectiveChanges,
	DisableDirectiveRequest,
} from "../types/directives.ts";
import {
	getPositionOfColumnAndLine,
	type SourceFileWithLineMap,
} from "../utils/getColumnAndLineOfPosition.ts";

export interface CommentDirectiveSyntax {
	/**
	 * Text that starts a comment, such as `"#"`.
	 */
	begin: string;

	/**
	 * Whether a comment line can go above the zero-based line without changing the content around it.
	 * Defaults to always being allowed.
	 */
	canInsertAbove?: (sourceText: string, line: number) => boolean;

	/**
	 * Text that ends a comment, such as `"-->"`, if it doesn't end with its line.
	 */
	end?: string;

	/**
	 * Offsets where the language parses a comment as starting.
	 */
	getCommentOffsets: (sourceText: string) => ReadonlySet<number>;

	/**
	 * Offset of the line start where a file directive is valid, or `undefined` if there is none.
	 * Defaults to the start of the file.
	 */
	getFileDirectiveOffset?: (sourceText: string) => number | undefined;
}

interface ExistingDirective {
	begin: number;
	selections: string[];
	selectionsEnd: number;
}

type IsCommentAt = (offset: number) => boolean;

interface SourceComment {
	begin: number;
	content: string;
	contentBegin: number;
	end: number;
}

export function createCommentDirectiveChanges(
	request: DisableDirectiveRequest,
	syntax: CommentDirectiveSyntax,
): DisableDirectiveChanges {
	let commentOffsets: ReadonlySet<number> | undefined;
	const isCommentAt: IsCommentAt = (offset) => {
		commentOffsets ??= syntax.getCommentOffsets(request.sourceText);
		return commentOffsets.has(offset);
	};

	const file = createFileDirectiveChange(request, syntax, isCommentAt);
	const nextLine = createNextLineDirectiveChange(request, syntax, isCommentAt);

	return { ...(file && { file }), ...(nextLine && { nextLine }) };
}

function appendSelection(
	existing: ExistingDirective,
	{ selection, sourceText }: DisableDirectiveRequest,
	syntax: CommentDirectiveSyntax,
): FileChange | undefined {
	if (existing.selections.includes(selection)) {
		return undefined;
	}

	return insertCommentText(
		existing.selectionsEnd,
		` ${selection}`,
		existing.begin,
		sourceText,
		syntax,
	);
}

function createFileDirectiveChange(
	request: DisableDirectiveRequest,
	syntax: CommentDirectiveSyntax,
	isCommentAt: IsCommentAt,
): FileChange | undefined {
	const { selection, sourceText } = request;
	const offset = syntax.getFileDirectiveOffset
		? syntax.getFileDirectiveOffset(sourceText)
		: 0;
	if (offset === undefined) {
		return undefined;
	}

	let existingDirective: ExistingDirective | undefined;
	let cursor = offset;

	while (cursor < sourceText.length) {
		const commentBegin = cursor + sourceText.slice(cursor).search(/\S|$/);
		if (commentBegin >= sourceText.length) {
			break;
		}

		const comment = readComment(commentBegin, sourceText, syntax, isCommentAt);
		if (!comment) {
			break;
		}

		const directive = parseDirective(comment, "disable-file");
		if (directive) {
			if (directive.selections.includes(selection)) {
				return undefined;
			}

			existingDirective ??= directive;
		}

		cursor = comment.end;
	}

	return existingDirective
		? appendSelection(existingDirective, request, syntax)
		: insertDirective("disable-file", offset, "", request, syntax);
}

function createNextLineDirectiveChange(
	request: DisableDirectiveRequest,
	syntax: CommentDirectiveSyntax,
	isCommentAt: IsCommentAt,
): FileChange | undefined {
	const { line, sourceText } = request;
	if (line < 0) {
		return undefined;
	}

	const source: SourceFileWithLineMap = { text: sourceText };
	const lineBegin = getLineBegin(source, line);

	// Languages can apply a next-line directive to only the line right after it,
	// so a second one below it would take the first one's target away.
	if (line > 0) {
		const previousLineBegin = getLineBegin(source, line - 1);

		// A line past the end of the text is clamped to the last line.
		if (lineBegin === previousLineBegin) {
			return undefined;
		}

		const comment = readComment(
			previousLineBegin + getIndentation(sourceText, previousLineBegin).length,
			sourceText,
			syntax,
			isCommentAt,
		);
		if (comment && comment.end <= lineBegin) {
			const existing = parseDirective(comment, "disable-next-line");
			if (existing) {
				return appendSelection(existing, request, syntax);
			}
		}
	}

	if (syntax.canInsertAbove && !syntax.canInsertAbove(sourceText, line)) {
		return undefined;
	}

	return insertDirective(
		"disable-next-line",
		lineBegin,
		getIndentation(sourceText, lineBegin),
		request,
		syntax,
	);
}

function getIndentation(sourceText: string, lineBegin: number): string {
	const restOfText = sourceText.slice(lineBegin);

	return restOfText.slice(0, restOfText.search(/[^\t ]|$/));
}

function getLineBegin(source: SourceFileWithLineMap, line: number): number {
	return getPositionOfColumnAndLine(source, { column: 0, line });
}

function insertCommentText(
	offset: number,
	text: string,
	commentBegin: number,
	sourceText: string,
	syntax: CommentDirectiveSyntax,
): FileChange | undefined {
	const change: FileChange = { range: { begin: offset, end: offset }, text };

	return syntax
		.getCommentOffsets(applyChangesToText([[change]], sourceText))
		.has(commentBegin)
		? change
		: undefined;
}

function insertDirective(
	type: CommentDirectiveType,
	offset: number,
	indentation: string,
	{ selection, sourceText }: DisableDirectiveRequest,
	syntax: CommentDirectiveSyntax,
): FileChange | undefined {
	const end = syntax.end ? ` ${syntax.end}` : "";
	const lineBreak = sourceText.includes("\r\n") ? "\r\n" : "\n";

	return insertCommentText(
		offset,
		`${indentation}${syntax.begin} flint-${type} ${selection}${end}${lineBreak}`,
		offset + indentation.length,
		sourceText,
		syntax,
	);
}

function parseDirective(
	comment: SourceComment,
	type: CommentDirectiveType,
): ExistingDirective | undefined {
	const [name, ...selections] = comment.content.trimStart().split(/\s+/);
	if (name !== `flint-${type}`) {
		return undefined;
	}

	return {
		begin: comment.begin,
		selections,
		selectionsEnd: comment.contentBegin + comment.content.length,
	};
}

function readComment(
	begin: number,
	sourceText: string,
	syntax: CommentDirectiveSyntax,
	isCommentAt: IsCommentAt,
): SourceComment | undefined {
	if (!sourceText.startsWith(syntax.begin, begin)) {
		return undefined;
	}

	const contentBegin = begin + syntax.begin.length;
	let contentEnd: number;
	let end: number;

	if (syntax.end) {
		contentEnd = sourceText.indexOf(syntax.end, contentBegin);
		if (contentEnd === -1) {
			return undefined;
		}
		end = contentEnd + syntax.end.length;
	} else {
		const restOfText = sourceText.slice(contentBegin);
		end = contentBegin + restOfText.search(/[\r\n]|$/);
		contentEnd = end;
	}

	if (!isCommentAt(begin)) {
		return undefined;
	}

	return {
		begin,
		content: sourceText.slice(contentBegin, contentEnd).trimEnd(),
		contentBegin,
		end,
	};
}
