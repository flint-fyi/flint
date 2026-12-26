import path from "node:path";

import { markdownToMdast } from "satteri";
import * as tsutils from "ts-api-utils";
import ts from "typescript";
import { EXIT, visit } from "unist-util-visit";
import type { TextDocument } from "vscode-languageserver-textdocument";
import { parse as parseYaml, YAMLSyntaxError } from "yaml-unist-parser";

import { applyChangesToText, type FileChange } from "@flint.fyi/core";

export interface DisableDirectiveChanges {
	file?: FileChange;
	line?: FileChange;
}

interface DirectiveComment {
	begin: string;
	end: string;
	existingNextLineDirective: RegExp;
	isCommentAt(text: string, offset: number, filePath: string): boolean;
	splitsContentAbove?(text: string, line: number): boolean;
}

interface NextLineDirectivePlacement {
	change: FileChange;
	commentOffset: number;
}

const lineComment: DirectiveComment = {
	begin: "//",
	end: "",
	existingNextLineDirective: /^\s*\/\/\s*flint-disable-next-line\s/,
	isCommentAt: isTypeScriptCommentAt,
};
const hashComment: DirectiveComment = {
	begin: "#",
	end: "",
	existingNextLineDirective: /^\s*#\s*flint-disable-next-line\s/,
	isCommentAt: isYamlCommentAt,
};
const markdownComment: DirectiveComment = {
	begin: "<!--",
	end: " -->",
	existingNextLineDirective: /^\s*<!--\s*flint-disable-next-line\s/,
	isCommentAt: isMarkdownCommentAt,
	splitsContentAbove: splitsMarkdownContentAbove,
};

const directiveCommentsByExtension = new Map<string, DirectiveComment>([
	[".cjs", lineComment],
	[".cts", lineComment],
	[".js", lineComment],
	[".jsx", lineComment],
	[".md", markdownComment],
	[".mjs", lineComment],
	[".mts", lineComment],
	[".ts", lineComment],
	[".tsx", lineComment],
	[".yaml", hashComment],
	[".yml", hashComment],
]);

const markdownContainerTypes = new Set([
	"blockquote",
	"list",
	"listItem",
	"root",
]);

export function createDisableDirectiveChanges(
	filePath: string,
	ruleId: string,
	line: number,
	document: TextDocument,
): DisableDirectiveChanges | undefined {
	const comment = directiveCommentsByExtension.get(path.extname(filePath));
	if (!comment) {
		return undefined;
	}

	const text = document.getText();
	const lineBreak = text.includes("\r\n") ? "\r\n" : "\n";
	// Markdown front matter has to stay first, and a directive after it comes
	// after content, so no position for a file directive both keeps it intact
	// and is honored.
	const fileChange =
		comment === markdownComment && text.startsWith("---")
			? undefined
			: insertText(
					text.startsWith("#!")
						? document.offsetAt({ character: 0, line: 1 })
						: 0,
					`${comment.begin} flint-disable-file ${ruleId}${comment.end}${lineBreak}`,
				);
	const placement = createNextLineDirectivePlacement(
		comment,
		ruleId,
		line,
		document,
		lineBreak,
	);
	// Where the language does not read the directive as a comment, such as in
	// JSX text, a template literal, a YAML block scalar, or a Markdown code
	// block, it would be file content that disables nothing.
	const lineChange =
		placement &&
		comment.isCommentAt(
			applyChangesToText([[placement.change]], text),
			placement.commentOffset,
			filePath,
		)
			? placement.change
			: undefined;

	return {
		...(fileChange && { file: fileChange }),
		...(lineChange && { line: lineChange }),
	};
}

// YAML and Markdown next-line directives only cover the line right after them,
// so a stacked second directive would hide the first one's target.
function createNextLineDirectivePlacement(
	comment: DirectiveComment,
	ruleId: string,
	line: number,
	document: TextDocument,
	lineBreak: string,
): NextLineDirectivePlacement | undefined {
	const previousLine =
		line > 0 ? getLineText(document, line - 1).trimEnd() : "";

	if (
		comment.existingNextLineDirective.test(previousLine) &&
		previousLine.endsWith(comment.end.trim())
	) {
		const selectionEnd = previousLine
			.slice(0, previousLine.length - comment.end.trim().length)
			.trimEnd().length;

		return {
			change: insertText(
				document.offsetAt({ character: selectionEnd, line: line - 1 }),
				` ${ruleId}`,
			),
			commentOffset: document.offsetAt({
				character: previousLine.length - previousLine.trimStart().length,
				line: line - 1,
			}),
		};
	}

	if (comment.splitsContentAbove?.(document.getText(), line)) {
		return undefined;
	}

	const indentation = /^[\t ]*/.exec(getLineText(document, line))?.[0] ?? "";
	const lineOffset = document.offsetAt({ character: 0, line });

	return {
		change: insertText(
			lineOffset,
			`${indentation}${comment.begin} flint-disable-next-line ${ruleId}${comment.end}${lineBreak}`,
		),
		commentOffset: lineOffset + indentation.length,
	};
}

function getLineText(document: TextDocument, line: number): string {
	return document
		.getText({
			end: { character: 0, line: line + 1 },
			start: { character: 0, line },
		})
		.replace(/\r?\n$/, "");
}

function insertText(offset: number, text: string): FileChange {
	return { range: { begin: offset, end: offset }, text };
}

function isMarkdownCommentAt(text: string, offset: number): boolean {
	let isComment = false;

	visit(markdownToMdast(text), "html", (node) => {
		if (node.position?.start.offset !== offset) {
			return undefined;
		}

		isComment = true;
		return EXIT;
	});

	return isComment;
}

function isTypeScriptCommentAt(
	text: string,
	offset: number,
	filePath: string,
): boolean {
	const sourceFile = ts.createSourceFile(
		filePath,
		text,
		ts.ScriptTarget.Latest,
		true,
	);

	for (const comment of tsutils.iterateComments(sourceFile)) {
		if (comment.pos === offset) {
			return true;
		}
	}

	return false;
}

function isYamlCommentAt(text: string, offset: number): boolean {
	try {
		return parseYaml(text).comments.some(
			(comment) => comment.position.start.offset === offset,
		);
	} catch (error) {
		if (error instanceof YAMLSyntaxError) {
			return false;
		}

		throw error;
	}
}

// An HTML comment ends the Markdown block it is written in, so one above a
// later line of a paragraph or a table would split that block in two.
// Front matter has to stay first, so no comment can go above it either.
function splitsMarkdownContentAbove(text: string, line: number): boolean {
	let splitsContent = false;

	visit(markdownToMdast(text), (node) => {
		if (markdownContainerTypes.has(node.type) || !node.position) {
			return undefined;
		}

		const firstLine = node.position.start.line - 1;

		if (
			line > node.position.end.line - 1 ||
			(node.type === "yaml" ? line < firstLine : line <= firstLine)
		) {
			return undefined;
		}

		splitsContent = true;
		return EXIT;
	});

	return splitsContent;
}
