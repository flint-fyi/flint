import {
	getTSNodeRange,
	typescriptLanguage,
} from "@flint.fyi/typescript-language";
import { SyntaxKind } from "@flint.fyi/typescript-language/native/ast";

import { ruleCreator } from "./ruleCreator.ts";
import { isDeclaredInNodeTypes } from "./utils/isDeclaredInNodeTypes.ts";

export default ruleCreator.createRule(typescriptLanguage, {
	about: {
		description:
			"Prevent direct use of `process.exit()` for better error handling and testing.",
		id: "processExits",
		presets: ["logical", "logicalStrict"],
	},
	messages: {
		noProcessExit: {
			primary:
				"Prefer throwing errors or returning exit codes over terminating with `process.exit()` directly.",
			secondary: [
				"Calling `process.exit()` immediately terminates the Node.js process, preventing proper cleanup and making code harder to test.",
				"Throwing errors allows proper error handling and stack traces.",
				"For CLI applications, return exit codes from the main function instead.",
			],
			suggestions: [
				"Throw an error to signal failure with proper error handling",
				"Return an exit code from the main function for CLI applications",
			],
		},
	},
	setup(context) {
		return {
			visitors: {
				CallExpression(node, { sourceFile, typeChecker }) {
					if (
						node.expression.kind === SyntaxKind.PropertyAccessExpression &&
						node.expression.expression.kind === SyntaxKind.Identifier &&
						node.expression.expression.text === "process" &&
						node.expression.name.kind === SyntaxKind.Identifier &&
						node.expression.name.text === "exit" &&
						isDeclaredInNodeTypes(node.expression, typeChecker)
					) {
						context.report({
							message: "noProcessExit",
							range: getTSNodeRange(node.expression, sourceFile),
						});
					}
				},
			},
		};
	},
});
