import {
	getTSNodeRange,
	typescriptLanguage,
	type AST,
} from "@flint.fyi/typescript-language";
import { SyntaxKind } from "@flint.fyi/typescript-language/native/ast";
import { TypeFlags } from "@flint.fyi/typescript-language/native/sync";

import { ruleCreator } from "./ruleCreator.ts";

function getRegexFlags(node: AST.Expression, sourceFile: AST.SourceFile) {
	switch (node.kind) {
		case SyntaxKind.CallExpression:
		case SyntaxKind.NewExpression:
			if (
				node.expression.kind === SyntaxKind.Identifier &&
				node.expression.text === "RegExp" &&
				node.arguments
			) {
				if (node.arguments.length < 2) {
					return "";
				}

				// eslint-disable-next-line @typescript-eslint/no-non-null-assertion
				const flagsArg = node.arguments[1]!;

				if (flagsArg.kind === SyntaxKind.StringLiteral) {
					return flagsArg.text;
				}
			}

			return;

		case SyntaxKind.RegularExpressionLiteral: {
			const text = node.getText(sourceFile);
			const lastSlash = text.lastIndexOf("/");
			return lastSlash === -1 ? "" : text.slice(lastSlash + 1);
		}

		default:
			return;
	}
}

export default ruleCreator.createRule(typescriptLanguage, {
	about: {
		description:
			"Reports `matchAll()` and `replaceAll()` calls with regex arguments missing the global flag.",
		id: "regexAllGlobalFlags",
		presets: ["logical", "logicalStrict"],
	},
	messages: {
		missingGlobalFlag: {
			primary:
				"The regex argument to `{{ method }}()` requires the global (`g`) flag.",
			secondary: [
				"String.prototype.{{ method }}() throws a TypeError at runtime if the regex argument lacks the global flag.",
			],
			suggestions: ["Add the global (g) flag to the regex."],
		},
	},
	setup(context) {
		return {
			visitors: {
				CallExpression: (node, { sourceFile, typeChecker }) => {
					if (node.expression.kind !== SyntaxKind.PropertyAccessExpression) {
						return;
					}

					const methodName = node.expression.name.text;
					if (methodName !== "matchAll" && methodName !== "replaceAll") {
						return;
					}

					const expectedArgCount = methodName === "matchAll" ? 1 : 2;
					if (node.arguments.length < expectedArgCount) {
						return;
					}

					// eslint-disable-next-line @typescript-eslint/no-non-null-assertion
					const firstArg = node.arguments[0]!;

					const objectType = typeChecker.getTypeAtLocation(
						node.expression.expression,
					);
					if (!(objectType.flags & TypeFlags.StringLike)) {
						return;
					}

					const flags = getRegexFlags(firstArg, sourceFile);
					if (flags === undefined || flags.includes("g")) {
						return;
					}

					context.report({
						data: { method: methodName },
						message: "missingGlobalFlag",
						range: getTSNodeRange(firstArg, sourceFile),
					});
				},
			},
		};
	},
});
