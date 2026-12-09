import { isNodeFlagSet } from "ts-api-utils";
import ts, { SyntaxKind } from "typescript";

import type * as AST from "../types/ast.ts";

/**
 * Whether `statement` declares a name scoped to its enclosing block,
 * such as a `let`, `const`, `using`, `class`, or `interface` declaration.
 */
export function isBlockScopedDeclaration(statement: AST.Statement): boolean {
	switch (statement.kind) {
		case SyntaxKind.ClassDeclaration:
		case SyntaxKind.EnumDeclaration:
		case SyntaxKind.FunctionDeclaration:
		case SyntaxKind.InterfaceDeclaration:
		case SyntaxKind.ModuleDeclaration:
		case SyntaxKind.TypeAliasDeclaration:
			return true;

		case SyntaxKind.VariableStatement:
			return isNodeFlagSet(statement.declarationList, ts.NodeFlags.BlockScoped);

		default:
			return false;
	}
}
