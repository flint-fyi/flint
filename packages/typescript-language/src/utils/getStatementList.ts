import { SyntaxKind } from "typescript";

import type * as AST from "../types/ast.ts";

/**
 * The list of statements that directly contains `node`, if its parent holds one,
 * as opposed to a single-statement position such as the body of an `if`.
 */
export function getStatementList(
	node: AST.AnyNode,
): readonly AST.Statement[] | undefined {
	switch (node.parent.kind) {
		case SyntaxKind.Block:
		case SyntaxKind.CaseClause:
		case SyntaxKind.DefaultClause:
		case SyntaxKind.ModuleBlock:
		case SyntaxKind.SourceFile:
			return node.parent.statements;

		default:
			return undefined;
	}
}
