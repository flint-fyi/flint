import {
	getTSNodeRange,
	typescriptLanguage,
} from "@flint.fyi/typescript-language";
import { SyntaxKind } from "@flint.fyi/typescript-language/native/ast";

import { ruleCreator } from "./ruleCreator.ts";

export default ruleCreator.createRule(typescriptLanguage, {
	about: {
		description: "Enforces one variable per declaration statement.",
		id: "singleVariableDeclarations",
		presets: ["logical", "logicalStrict"],
	},
	messages: {
		singleVariable: {
			primary: "Split this into separate variable declarations.",
			secondary: [
				"Declaring multiple variables in one statement can reduce readability.",
			],
			suggestions: ["Use separate declaration statements for each variable."],
		},
	},
	setup(context) {
		return {
			visitors: {
				ForStatement: (node, { sourceFile }) => {
					if (
						node.initializer?.kind === SyntaxKind.VariableDeclarationList &&
						node.initializer.declarations.length > 1
					) {
						context.report({
							message: "singleVariable",
							range: getTSNodeRange(node.initializer, sourceFile),
						});
					}
				},
				VariableStatement: (node, { sourceFile }) => {
					if (node.declarationList.declarations.length > 1) {
						context.report({
							message: "singleVariable",
							range: getTSNodeRange(node.declarationList, sourceFile),
						});
					}
				},
			},
		};
	},
});
