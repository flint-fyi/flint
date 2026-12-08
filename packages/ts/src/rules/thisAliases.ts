import { typescriptLanguage, type AST } from "@flint.fyi/typescript-language";
import { SyntaxKind } from "@flint.fyi/typescript-language/native/ast";

import { ruleCreator } from "./ruleCreator.ts";

export default ruleCreator.createRule(typescriptLanguage, {
	about: {
		description: "Reports assigning `this` to a variable.",
		id: "thisAliases",
		presets: ["logical", "logicalStrict"],
	},
	messages: {
		noThisAlias: {
			primary:
				"Assigning `this` to a variable is unnecessary with arrow functions.",
			secondary: [
				"Arrow functions preserve the surrounding `this` context automatically.",
				"Aliasing `this` is a pre-ES2015 pattern that is no longer needed.",
			],
			suggestions: [
				"Use arrow functions to preserve the `this` context.",
				"Access `this` directly instead of through an alias.",
			],
		},
	},
	setup(context) {
		return {
			visitors: {
				BinaryExpression(node: AST.BinaryExpression, { sourceFile }) {
					if (
						node.operatorToken.kind !== SyntaxKind.EqualsToken ||
						node.right.kind !== SyntaxKind.ThisKeyword ||
						node.left.kind !== SyntaxKind.Identifier
					) {
						return;
					}

					context.report({
						message: "noThisAlias",
						range: {
							begin: node.getStart(sourceFile),
							end: node.getEnd(),
						},
					});
				},
				VariableDeclaration(node: AST.VariableDeclaration, { sourceFile }) {
					if (
						node.initializer?.kind !== SyntaxKind.ThisKeyword ||
						node.name.kind !== SyntaxKind.Identifier
					) {
						return;
					}

					context.report({
						message: "noThisAlias",
						range: {
							begin: node.getStart(sourceFile),
							end: node.getEnd(),
						},
					});
				},
			},
		};
	},
});
