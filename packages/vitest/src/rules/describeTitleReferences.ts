import { SyntaxKind, type TypeChecker } from "typescript";

import {
	getScopeManager,
	getTSNodeRange,
	typescriptLanguage,
	type AST,
	type Scope,
} from "@flint.fyi/typescript-language";
import { nullThrows } from "@flint.fyi/utils";

import { ruleCreator } from "../ruleCreator.ts";
import { parseVitestFunctionCall } from "../utils/parseVitestFunctionCall.ts";

export default ruleCreator.createRule(typescriptLanguage, {
	about: {
		description:
			"Enforces using functions or classes as `describe()` titles instead of equivalent strings.",
		id: "describeTitleReferences",
		presets: ["stylistic"],
	},
	messages: {
		preferReference: {
			primary: "Prefer using `{{ name }}` as the describe title.",
			secondary: [
				"Referencing the function or class keeps the describe title synchronized with its name.",
			],
			suggestions: ["Replace this string with `{{ name }}`."],
		},
	},
	setup(context) {
		return {
			visitors: {
				CallExpression(node, { sourceFile, typeChecker }) {
					if (
						node.arguments.length < 2 ||
						parseVitestFunctionCall(node)?.kind !== "describe"
					) {
						return;
					}

					const [title] = node.arguments;
					if (!title) {
						return;
					}

					if (
						title.kind === SyntaxKind.StringLiteral &&
						isFunctionOrClassInScope(title.text, node, sourceFile, typeChecker)
					) {
						reportReference(title, title.text, sourceFile);
						return;
					}

					if (
						title.kind === SyntaxKind.PropertyAccessExpression &&
						title.expression.kind === SyntaxKind.Identifier &&
						title.name.text === "name" &&
						isFunctionOrClassInScope(
							title.expression.text,
							node,
							sourceFile,
							typeChecker,
						)
					) {
						reportReference(title, title.expression.text, sourceFile);
					}
				},
			},
		};

		function reportReference(
			node: AST.Expression,
			name: string,
			sourceFile: AST.SourceFile,
		): void {
			context.report({
				data: { name },
				fix: [
					{
						range: getTSNodeRange(node, sourceFile),
						text: name,
					},
				],
				message: "preferReference",
				range: getTSNodeRange(node, sourceFile),
			});
		}
	},
});

function isFunctionOrClassInScope(
	name: string,
	node: AST.CallExpression,
	sourceFile: AST.SourceFile,
	typeChecker: TypeChecker,
): boolean {
	let scope: Scope | undefined = getScopeManager(sourceFile).getScope(node);

	while (scope) {
		const variable = scope.variables.find(
			(scopeVariable) => scopeVariable.name === name,
		);
		if (variable) {
			const declaration = nullThrows(
				variable.declarations[0],
				"scope variables always have a declaration",
			);
			const type = typeChecker.getTypeAtLocation(declaration);
			return (
				type.getCallSignatures().length > 0 ||
				type.getConstructSignatures().length > 0
			);
		}

		scope = scope.upper;
	}

	return false;
}
