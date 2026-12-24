import { SyntaxKind, type Type } from "typescript";

import type { AST, Checker } from "@flint.fyi/typescript-language";

export function isRuleTesterDescribeCall(
	node: AST.CallExpression,
	typeChecker: Checker,
): boolean {
	const declaration = typeChecker.getResolvedSignature(node)?.declaration;

	return (
		declaration?.kind === SyntaxKind.MethodDeclaration &&
		declaration.name.kind === SyntaxKind.Identifier &&
		declaration.name.text === "describe" &&
		isRuleTesterType(typeChecker.getTypeAtLocation(declaration.parent))
	);
}

function isRuleTesterType(type: Type): boolean {
	return (
		type.getSymbol()?.getName() === "RuleTester" ||
		!!type.getBaseTypes()?.some(isRuleTesterType)
	);
}
