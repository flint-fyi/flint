import {
	getTSNodeRange,
	isGlobalVariable,
	typescriptLanguage,
	type AST,
	type Checker,
} from "@flint.fyi/typescript-language";
import {
	isAssignmentOperator,
	SyntaxKind,
} from "@flint.fyi/typescript-language/native/ast";
import type { Program } from "@flint.fyi/typescript-language/native/sync";

import { ruleCreator } from "./ruleCreator.ts";
import { skipParentheses } from "./utils/skipParentheses.ts";

function isGlobalIdentifier(
	node: AST.Expression,
	typeChecker: Checker,
	program: Program,
): boolean {
	const unwrapped = skipParentheses(node);
	return (
		unwrapped.kind === SyntaxKind.Identifier &&
		isGlobalVariable(unwrapped, typeChecker, program)
	);
}

export default ruleCreator.createRule(typescriptLanguage, {
	about: {
		description:
			"Reports attempting to assign to read-only global variables such as undefined, NaN, Infinity, Object, etc.",
		id: "globalAssignments",
		presets: ["javascript"],
	},
	messages: {
		noGlobalAssign: {
			primary:
				"Read-only global variables should not be reassigned or modified.",
			secondary: [
				"Global variables like undefined, NaN, Infinity, and built-in objects like Object and Array are read-only and should not be modified.",
				"Attempting to reassign these globals can lead to confusing behavior and potential bugs in your code.",
				"In strict mode, reassigning these globals will throw a TypeError at runtime.",
			],
			suggestions: [
				"Use a different variable name instead of shadowing or reassigning globals.",
				"If you need a similar name, consider using a more specific name that doesn't conflict with global variables.",
			],
		},
	},
	setup(context) {
		return {
			visitors: {
				BinaryExpression: (node, { program, sourceFile, typeChecker }) => {
					if (
						isAssignmentOperator(node.operatorToken.kind) &&
						isGlobalIdentifier(node.left, typeChecker, program)
					) {
						context.report({
							message: "noGlobalAssign",
							range: getTSNodeRange(node.left, sourceFile),
						});
					}
				},
				PostfixUnaryExpression: (
					node,
					{ program, sourceFile, typeChecker },
				) => {
					if (isGlobalIdentifier(node.operand, typeChecker, program)) {
						context.report({
							message: "noGlobalAssign",
							range: getTSNodeRange(node.operand, sourceFile),
						});
					}
				},
				PrefixUnaryExpression: (node, { program, sourceFile, typeChecker }) => {
					if (
						(node.operator === SyntaxKind.PlusPlusToken ||
							node.operator === SyntaxKind.MinusMinusToken) &&
						isGlobalIdentifier(node.operand, typeChecker, program)
					) {
						context.report({
							message: "noGlobalAssign",
							range: getTSNodeRange(node.operand, sourceFile),
						});
					}
				},
			},
		};
	},
});
