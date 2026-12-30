import type { Document, Root, YamlUnistNode } from "yaml-unist-parser";

import {
	getColumnAndLineOfPosition,
	getPositionOfColumnAndLine,
	type CommentDirective,
	type DirectiveCollection,
	type DisableDirectiveCreator,
	type FileChange,
	type SourceFileWithLineMap,
} from "@flint.fyi/core";

export function prepareYamlDisableDirectives(
	root: Root,
	sourceText: string,
	{ directives, fileDirective }: DirectiveCollection,
): DisableDirectiveCreator | undefined {
	const firstLineOffset = sourceText.startsWith("\uFEFF") ? 1 : 0;
	const hasShebang = sourceText.startsWith("#!", firstLineOffset);
	const lineCount = root.position.end.line;
	if (hasShebang && lineCount === 1) {
		return undefined;
	}

	const nextLineDirectives = new Map<number, CommentDirective>();
	for (const directive of directives) {
		if (directive.type === "disable-next-line") {
			nextLineDirectives.set(directive.range.begin.line + 1, directive);
		}
	}

	const source = { text: sourceText };
	const blockedDocumentLines = getBlockedDocumentLines(root, source);
	const lineBreak = sourceText.includes("\r\n") ? "\r\n" : "\n";
	const fileDirectiveOffset = hasShebang
		? sourceText.indexOf("\n") + 1
		: firstLineOffset;
	let continuationLines: Set<number> | undefined;

	return {
		createFileChange: (ruleId) =>
			fileDirective
				? appendRuleId(sourceText, fileDirective, ruleId)
				: insert(
						fileDirectiveOffset,
						`# flint-disable-file ${ruleId}${lineBreak}`,
					),
		createNextLineChange,
	};

	function createNextLineChange(
		line: number,
		ruleId: string,
	): FileChange | undefined {
		if (
			line < 0 ||
			line >= lineCount ||
			(line === 0 && hasShebang) ||
			blockedDocumentLines.has(line)
		) {
			return undefined;
		}

		const existing = nextLineDirectives.get(line);
		if (existing) {
			return appendRuleId(sourceText, existing, ruleId);
		}

		continuationLines ??= getScalarContinuationLines(root);
		if (continuationLines.has(line)) {
			return undefined;
		}

		const offset =
			line === 0
				? firstLineOffset
				: getPositionOfColumnAndLine(source, { column: 0, line });
		const indentation = /^[\t ]*(?=\S)/.exec(sourceText.slice(offset));
		if (!indentation) {
			return undefined;
		}

		return insert(
			offset,
			`${indentation[0]}# flint-disable-next-line ${ruleId}${lineBreak}`,
		);
	}
}

function appendRuleId(
	sourceText: string,
	directive: CommentDirective,
	ruleId: string,
): FileChange {
	const { begin, end } = directive.range;
	return insert(
		begin.raw + sourceText.slice(begin.raw, end.raw).trimEnd().length,
		` ${ruleId}`,
	);
}

function followsImplicitEnd(
	previous: Document | undefined,
	line: number,
): boolean {
	if (!previous || previous.documentEndMarker) {
		return false;
	}

	const [head, body] = previous.children;
	const [content = head] = body.children;
	const { end } = content.position;
	return line === (end.column === 1 ? end.line : end.line + 1);
}

function getBlockedDocumentLines(
	root: Root,
	source: SourceFileWithLineMap,
): Set<number> {
	const lines = new Set<number>();
	let previous: Document | undefined;

	for (const document of root.children) {
		const [head, body] = document.children;
		const [content] = body.children;
		const { line } = head.position.start;

		// A leading comment can become the start of a detached empty document.
		if (!content && !followsImplicitEnd(previous, line)) {
			lines.add(line - 1);
		}

		// An unindented root scalar absorbs comments before the next document marker.
		if (
			(content?.type === "blockFolded" || content?.type === "blockLiteral") &&
			!content.indent &&
			content.position.end.offset < source.text.length
		) {
			const { end, start } = content.position;
			const firstContent = /\n( *[^ \r\n])/.exec(
				source.text.slice(start.offset, end.offset),
			)?.[1];
			const markerIndex = source.text.slice(end.offset).search(/\S/);
			if (!firstContent?.startsWith(" ") && markerIndex !== -1) {
				lines.add(
					getColumnAndLineOfPosition(source, end.offset + markerIndex).line,
				);
			}
		}

		previous = document;
	}

	return lines;
}

function getScalarContinuationLines(root: Root): Set<number> {
	const lines = new Set<number>();

	function visit(node: YamlUnistNode): void {
		const { end, start } = node.position;
		if (start.line === end.line) {
			return;
		}

		if ("children" in node) {
			for (const child of node.children) {
				visit(child);
			}
			return;
		}

		if (!("value" in node)) {
			return;
		}

		// YAML positions are one-based and a block scalar can end at the start of the following line.
		const lastLine = end.column === 1 ? end.line - 1 : end.line;
		for (let line = start.line; line < lastLine; line++) {
			lines.add(line);
		}
	}

	visit(root);
	return lines;
}

function insert(offset: number, text: string): FileChange {
	return { range: { begin: offset, end: offset }, text };
}
