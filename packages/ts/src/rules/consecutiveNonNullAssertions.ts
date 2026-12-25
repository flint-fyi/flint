import { typescriptLanguage } from "@flint.fyi/typescript-language";
import { SyntaxKind } from "@flint.fyi/typescript-language/native/ast";

import { ruleCreator } from "./ruleCreator.ts";

export default ruleCreator.createRule(typescriptLanguage, {
	about: {
		description: "Reports unnecessary extra non-null assertions.",
		id: "consecutiveNonNullAssertions",
		presets: ["logical", "logicalStrict"],
	},
	messages: {
		consecutiveNonNullAssertion: {
			primary: "Consecutive non-null assertion operators are unnecessary.",
			secondary: [
				"The non-null assertion operator (`!`) is used to assert that a value is not null or undefined.",
				"Using it multiple times in a row does not do anything, and just takes up space unnecessarily.",
			],
			suggestions: ["Remove the redundant non-null assertion operator."],
		},
	},
	setup(context) {
		return {
			visitors: {
				NonNullExpression: (node) => {
					if (node.parent.kind !== SyntaxKind.NonNullExpression) {
						return;
					}

					context.report({
						fix: {
							range: {
								begin: node.end,
								end: node.parent.end,
							},
							text: "",
						},
						message: "consecutiveNonNullAssertion",
						range: {
							begin: node.end - 1,
							end: node.parent.end,
						},
					});
				},
			},
		};
	},
});
