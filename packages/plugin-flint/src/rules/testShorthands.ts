import { SyntaxKind } from "typescript";

import type { FileChange } from "@flint.fyi/core";
import {
	getTSNodeRange,
	typescriptLanguage,
} from "@flint.fyi/typescript-language";

import { getRuleTesterDescribedCases } from "../utils/getRuleTesterDescribedCases.ts";
import { ruleCreator } from "./ruleCreator.ts";

export default ruleCreator.createRule(typescriptLanguage, {
	about: {
		description:
			"Test cases with only a code property can use string shorthand syntax instead of object literal syntax.",
		id: "testShorthands",
		presets: ["logical", "logicalStrict"],
	},
	messages: {
		testShorthands: {
			primary: "Use string shorthand for test cases with only a code property.",
			secondary: [
				"String shorthand syntax is more concise: `valid: ['code here']` instead of `valid: [{ code: 'code here' }]`.",
				"Object literal syntax should be reserved for test cases with additional properties like fileName or options.",
			],
			suggestions: ["Switch the test case to shorthand syntax."],
		},
	},
	setup(context) {
		return {
			visitors: {
				CallExpression(node, { sourceFile, typeChecker }) {
					const describedCases = getRuleTesterDescribedCases(node, typeChecker);
					if (!describedCases) {
						return;
					}

					for (const testCase of describedCases.valid) {
						const caseNode = testCase.nodes.case;
						if (
							caseNode.kind === SyntaxKind.ObjectLiteralExpression &&
							caseNode.properties.length === 1 &&
							caseNode.properties[0]?.name?.kind === SyntaxKind.Identifier &&
							caseNode.properties[0].name.text === "code"
						) {
							let fix: FileChange | undefined;
							if (
								caseNode.properties[0].kind === SyntaxKind.PropertyAssignment
							) {
								fix = {
									range: getTSNodeRange(caseNode, sourceFile),
									text: caseNode.properties[0].initializer.getText(sourceFile),
								};
							}
							context.report({
								fix,
								message: "testShorthands",
								range: getTSNodeRange(caseNode.properties[0], sourceFile),
							});
						}
					}
				},
			},
		};
	},
});
