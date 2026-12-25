import { SyntaxKind } from "typescript";

import type { AST, Checker } from "@flint.fyi/typescript-language";

import { findProperty } from "./findProperty.ts";
import { isRuleTesterDescribeCall } from "./isRuleTesterDescribeCall.ts";

export interface RuleTesterCases {
	invalid: AST.ArrayLiteralExpression;
	valid: AST.ArrayLiteralExpression;
}

export function getRuleTesterCaseArrays(
	node: AST.CallExpression,
	typeChecker: Checker,
): RuleTesterCases | undefined {
	if (node.arguments.length !== 2) {
		return;
	}

	const argument = node.arguments[1];
	if (argument?.kind !== SyntaxKind.ObjectLiteralExpression) {
		return;
	}

	const valid = findProperty(
		argument.properties,
		"valid",
		(node): node is AST.ArrayLiteralExpression =>
			node.kind === SyntaxKind.ArrayLiteralExpression,
	);

	const invalid = findProperty(
		argument.properties,
		"invalid",
		(node): node is AST.ArrayLiteralExpression =>
			node.kind === SyntaxKind.ArrayLiteralExpression,
	);

	if (!valid || !invalid || !isRuleTesterDescribeCall(node, typeChecker)) {
		return;
	}

	return { invalid, valid };
}
