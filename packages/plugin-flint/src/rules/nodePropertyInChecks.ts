import {
	getTSNodeRange,
	typescriptLanguage,
} from "@flint.fyi/typescript-language";
import { SyntaxKind } from "@flint.fyi/typescript-language/native/ast";

import { isTypeFromTS } from "../utils/isTypeFromTS.ts";
import { ruleCreator } from "./ruleCreator.ts";

export default ruleCreator.createRule(typescriptLanguage, {
	about: {
		description:
			"Disallows using the `in` operator to check properties on TypeScript nodes.",
		id: "nodePropertyInChecks",
		presets: ["logical", "logicalStrict"],
	},
	messages: {
		nodePropertyInChecks: {
			primary:
				"Avoid using the `in` operator to check properties on TypeScript nodes.",
			secondary: [
				"The `in` operator checks inherited properties and may not work reliably with TypeScript AST nodes.",
				"TypeScript AST nodes have complex prototype chains that can lead to unexpected results with `in` checks.",
			],
			suggestions: [
				"Access the property directly or compare `node.kind` to the matching `SyntaxKind` instead.",
			],
		},
	},
	setup(context) {
		return {
			visitors: {
				BinaryExpression(node, { sourceFile, typeChecker }) {
					if (
						node.operatorToken.kind === SyntaxKind.InKeyword &&
						isTypeFromTS(node.right, typeChecker, "Node")
					) {
						context.report({
							message: "nodePropertyInChecks",
							range: getTSNodeRange(node, sourceFile),
						});
					}
				},
			},
		};
	},
});
