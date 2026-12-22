import { SyntaxKind } from "typescript";

import {
	getScopeManager,
	getTSNodeRange,
	typescriptLanguage,
	type AST,
	type Scope,
	type ScopeVariable,
} from "@flint.fyi/typescript-language";

import { ruleCreator } from "../ruleCreator.ts";
import { parseVitestFunctionCall } from "../utils/parseVitestFunctionCall.ts";

export default ruleCreator.createRule(typescriptLanguage, {
	about: {
		description:
			"Reports string `describe` titles that match an in-scope function or class name.",
		id: "describeTitleReferences",
		presets: ["stylistic", "stylisticStrict"],
	},
	messages: {
		describeTitleReference: {
			primary:
				"Use the function or class itself as the `describe` title instead of a string with its name.",
			secondary: [
				"Vitest accepts a function or class as a `describe` title and uses its name.",
				"A hardcoded string title does not update when the function or class is renamed, so the test output can end up naming something that no longer exists.",
			],
			suggestions: [
				"Pass the function or class reference itself as the title.",
			],
		},
	},
	setup(context) {
		return {
			visitors: {
				CallExpression(node, { sourceFile }) {
					if (parseVitestFunctionCall(node)?.kind !== "describe") {
						return;
					}

					const [title] = node.arguments;
					if (
						!title ||
						(title.kind !== SyntaxKind.StringLiteral &&
							title.kind !== SyntaxKind.NoSubstitutionTemplateLiteral)
					) {
						return;
					}

					const scope = getScopeManager(sourceFile).getScope(node);
					const variable = resolveVariable(scope, title.text);
					if (!variable || !isFunctionOrClassVariable(variable)) {
						return;
					}

					const range = getTSNodeRange(title, sourceFile);
					context.report({
						fix: [{ range, text: title.text }],
						message: "describeTitleReference",
						range,
					});
				},
			},
		};
	},
});

function isFunctionOrClassExpression(node: AST.Expression): boolean {
	switch (node.kind) {
		case SyntaxKind.ArrowFunction:
		case SyntaxKind.ClassExpression:
		case SyntaxKind.FunctionExpression:
			return true;

		case SyntaxKind.AsExpression:
		case SyntaxKind.NonNullExpression:
		case SyntaxKind.ParenthesizedExpression:
		case SyntaxKind.SatisfiesExpression:
			return isFunctionOrClassExpression(node.expression);

		default:
			return false;
	}
}

function isFunctionOrClassVariable(variable: ScopeVariable): boolean {
	return variable.definitions.some((definition) => {
		switch (definition.kind) {
			case "class":
			case "function":
				return true;

			case "import":
				// An imported binding's kind can't be known from this file
				// alone, but the common case this rule targets is an imported
				// function or class under test. Namespace imports are objects,
				// not functions or classes, so they don't count.
				return !isNamespaceImport(definition.node, definition.identifier);

			case "variable":
				return (
					definition.node.kind === SyntaxKind.VariableDeclaration &&
					!!definition.node.initializer &&
					isFunctionOrClassExpression(definition.node.initializer)
				);

			default:
				return false;
		}
	});
}

function isNamespaceImport(
	node: AST.AnyNode,
	identifier: AST.Identifier,
): boolean {
	return (
		node.kind === SyntaxKind.ImportDeclaration &&
		node.importClause?.namedBindings?.kind === SyntaxKind.NamespaceImport &&
		node.importClause.namedBindings.name === identifier
	);
}

function resolveVariable(
	scope: Scope,
	name: string,
): ScopeVariable | undefined {
	let current: Scope | undefined = scope;
	while (current) {
		const variable = current.variables.find(
			(candidate) => candidate.name === name,
		);
		if (variable) {
			return variable;
		}

		current = current.upper;
	}

	return undefined;
}
