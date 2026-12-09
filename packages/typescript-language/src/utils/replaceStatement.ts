import ts, { SyntaxKind } from "typescript";

import type { Fix } from "@flint.fyi/core";

import { getTSNodeRange } from "../getTSNodeRange.ts";
import type * as AST from "../types/ast.ts";
import {
	addLeadingSemicolonIfNeeded,
	endsWithUnterminatedExpression,
	needsLeadingSemicolon,
	startsWithContinuation,
} from "./addLeadingSemicolonIfNeeded.ts";
import { getStatementList } from "./getStatementList.ts";

/**
 * Creates a change that replaces `statement` with `replacement`, a list of statements from the same file,
 * or removes `statement` when the list is empty.
 * The replacement keeps the statements' source text, including comments between and after them.
 * In a single-statement position, such as the body of an `if`, pass at most one statement.
 * Adds semicolons where automatic semicolon insertion (ASI) would otherwise
 * join the replacement with a neighboring statement.
 */
export function replaceStatement(
	statement: AST.Statement,
	replacement: readonly AST.Statement[],
	sourceFile: AST.SourceFile,
): Fix {
	const range = getTSNodeRange(statement, sourceFile);
	const statements = getStatementList(statement);
	const first = replacement[0];
	const last = replacement.at(-1);

	if (!first || !last) {
		return removeStatement(statement, statements, sourceFile);
	}

	const begin = getStartOfLeadingComments(first, sourceFile);
	const end = getEndOfTrailingComments(last.end, sourceFile);
	const text = sourceFile.text.slice(begin, end);

	if (!statements) {
		return { range, text };
	}

	const next = statements[statements.indexOf(statement) + 1];

	return {
		range,
		text: addLeadingSemicolonIfNeeded(
			statement,
			next &&
				startsWithContinuation(next.getText(sourceFile), sourceFile) &&
				endsWithUnterminatedExpression(last, sourceFile)
				? text.slice(0, last.end - begin) + ";" + text.slice(last.end - begin)
				: text,
			sourceFile,
		),
	};
}

function createTriviaScanner(
	position: number,
	sourceFile: AST.SourceFile,
): ts.Scanner {
	return ts.createScanner(
		sourceFile.languageVersion,
		false,
		sourceFile.languageVariant,
		sourceFile.text,
		undefined,
		position,
	);
}

function getEndOfTrailingComments(
	position: number,
	sourceFile: AST.SourceFile,
): number {
	const scanner = createTriviaScanner(position, sourceFile);
	let end = position;

	while (true) {
		switch (scanner.scan()) {
			case SyntaxKind.MultiLineCommentTrivia:
			case SyntaxKind.SingleLineCommentTrivia:
				end = scanner.getTokenEnd();
				break;

			case SyntaxKind.NewLineTrivia:
			case SyntaxKind.WhitespaceTrivia:
				break;

			default:
				return end;
		}
	}
}

function getStartOfLeadingComments(
	statement: AST.Statement,
	sourceFile: AST.SourceFile,
): number {
	const scanner = createTriviaScanner(statement.pos, sourceFile);

	while (true) {
		switch (scanner.scan()) {
			case SyntaxKind.NewLineTrivia:
			case SyntaxKind.WhitespaceTrivia:
				break;

			default:
				return scanner.getTokenStart();
		}
	}
}

function removeStatement(
	statement: AST.Statement,
	statements: readonly AST.Statement[] | undefined,
	sourceFile: AST.SourceFile,
): Fix {
	const range = getTSNodeRange(statement, sourceFile);

	if (!statements) {
		return { range, text: "{}" };
	}

	const next = statements[statements.indexOf(statement) + 1];

	if (
		!next ||
		!needsLeadingSemicolon(statement, next.getText(sourceFile), sourceFile)
	) {
		return { range, text: "" };
	}

	const nextBegin = next.getStart(sourceFile);

	return {
		range: { begin: range.begin, end: nextBegin },
		text: sourceFile.text.slice(range.end, nextBegin) + ";",
	};
}
