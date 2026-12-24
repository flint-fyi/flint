import type ts from "typescript";
import { SyntaxKind } from "typescript";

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
		isRuleTesterType(
			typeChecker.getTypeAtLocation(declaration.parent),
			typeChecker,
		)
	);
}

function isRuleTesterType(type: ts.Type, typeChecker: Checker): boolean {
	if (type.isIntersection()) {
		return type.types.some((subtype) => isRuleTesterType(subtype, typeChecker));
	}

	const symbol = type.getSymbol();
	if (!symbol) {
		return false;
	}

	return (
		symbol.getName() === "RuleTester" ||
		// Class expressions and instantiated generics only list bases on their declared type.
		!!typeChecker
			.getDeclaredTypeOfSymbol(symbol)
			.getBaseTypes()
			?.some((baseType) => isRuleTesterType(baseType, typeChecker))
	);
}
