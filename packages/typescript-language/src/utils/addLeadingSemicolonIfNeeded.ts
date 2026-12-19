import ts, { SyntaxKind } from "typescript";

import type * as AST from "../types/ast.ts";
import { getStatementList } from "./getStatementList.ts";

const continuationTokens = new Set([
	SyntaxKind.LessThanToken,
	SyntaxKind.MinusToken,
	SyntaxKind.NoSubstitutionTemplateLiteral,
	SyntaxKind.OpenBracketToken,
	SyntaxKind.OpenParenToken,
	SyntaxKind.PlusToken,
	SyntaxKind.SlashEqualsToken,
	SyntaxKind.SlashToken,
	SyntaxKind.TemplateHead,
]);

const expressionEndedKinds = new Set([
	SyntaxKind.ExportAssignment,
	SyntaxKind.ExpressionStatement,
	SyntaxKind.ReturnStatement,
	SyntaxKind.ThrowStatement,
	SyntaxKind.VariableStatement,
]);

/**
 * Prefixes `text` with a `;` if replacing `node` with it would otherwise continue the preceding statement.
 * That happens when `node` starts a statement, the preceding statement ends in an expression without a `;`,
 * and `text` starts with a token such as `(` or `[`.
 */
export function addLeadingSemicolonIfNeeded(
	node: AST.AnyNode,
	text: string,
	sourceFile: AST.SourceFile,
): string {
	return needsLeadingSemicolon(node, text, sourceFile) ? `;${text}` : text;
}

/**
 * Whether `statement` ends in an expression without a `;`,
 * so that a following line starting with a token such as `(` or `[` would continue it.
 */
export function endsWithUnterminatedExpression(
	statement: ts.Node,
	sourceFile: ts.SourceFile,
): boolean {
	const lastToken = statement.getLastToken(sourceFile);
	if (!lastToken || lastToken.kind === SyntaxKind.SemicolonToken) {
		return false;
	}

	for (
		let node: ts.Node = lastToken;
		node !== statement.parent;
		node = node.parent
	) {
		if (expressionEndedKinds.has(node.kind)) {
			return true;
		}
	}

	return false;
}

export function needsLeadingSemicolon(
	node: AST.AnyNode,
	text: string,
	sourceFile: AST.SourceFile,
): boolean {
	if (!startsWithContinuation(text, sourceFile)) {
		return false;
	}

	const begin = node.getStart(sourceFile);
	let statement: AST.AnyNode = node;
	let statements = getStatementList(statement);

	while (!statements) {
		if (statement.parent.getStart(sourceFile) !== begin) {
			return false;
		}

		statement = statement.parent;
		statements = getStatementList(statement);
	}

	const previous =
		statements[statements.indexOf(statement as AST.Statement) - 1];

	return !!previous && endsWithUnterminatedExpression(previous, sourceFile);
}

export function startsWithContinuation(
	text: string,
	sourceFile: AST.SourceFile,
): boolean {
	return continuationTokens.has(
		ts
			.createScanner(
				sourceFile.languageVersion,
				true,
				sourceFile.languageVariant,
				text,
			)
			.scan(),
	);
}
