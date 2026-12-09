import { SyntaxKind } from "typescript";

import {
	addLeadingSemicolonIfNeeded,
	getTSNodeRange,
	isGlobalDeclarationOfName,
	typescriptLanguage,
	type AST,
	type TypeScriptFileServices,
} from "@flint.fyi/typescript-language";

import { ruleCreator } from "./ruleCreator.ts";

export default ruleCreator.createRule(typescriptLanguage, {
	about: {
		description:
			"Reports using the `Array` constructor to create arrays instead of array literal syntax.",
		id: "arrayConstructors",
		presets: ["logical", "logicalStrict"],
	},
	messages: {
		preferLiteral: {
			primary: "Prefer array literal syntax over the `Array` constructor.",
			secondary: [
				"The `Array` constructor has confusing behavior with a single numeric argument, creating a sparse array instead of an array containing that number.",
				"Array literal syntax is clearer and avoids potential pitfalls.",
			],
			suggestions: ["Use array literal syntax like `[]` or `[1, 2, 3]`."],
		},
	},
	setup(context) {
		function checkNode(
			node: AST.CallExpression | AST.NewExpression,
			{ program, sourceFile, typeChecker }: TypeScriptFileServices,
		) {
			if (
				node.expression.kind !== SyntaxKind.Identifier ||
				node.expression.text !== "Array" ||
				shouldAllowCallOrNew(node) ||
				!isGlobalDeclarationOfName(
					node.expression,
					"Array",
					typeChecker,
					program,
				)
			) {
				return;
			}

			const argumentsText = node.arguments
				?.map((arg) => arg.getText(sourceFile))
				.join(", ");
			const range = getTSNodeRange(node, sourceFile);

			context.report({
				fix: {
					range,
					text: addLeadingSemicolonIfNeeded(
						node,
						`[${argumentsText}]`,
						sourceFile,
					),
				},
				message: "preferLiteral",
				range,
			});
		}

		return {
			visitors: {
				CallExpression: checkNode,
				NewExpression: checkNode,
			},
		};
	},
});

function getSoleArgument(node: AST.CallExpression | AST.NewExpression) {
	return node.arguments?.length === 1
		? // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
			node.arguments[0]!
		: undefined;
}

function shouldAllowCallOrNew(node: AST.CallExpression | AST.NewExpression) {
	if (node.typeArguments && !!node.typeArguments.length) {
		return true;
	}

	const soleArgument = getSoleArgument(node);
	return !!soleArgument && soleArgument.kind === SyntaxKind.NumericLiteral;
}
