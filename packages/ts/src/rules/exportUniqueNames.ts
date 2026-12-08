import {
	getTSNodeRange,
	typescriptLanguage,
	type AST,
} from "@flint.fyi/typescript-language";
import {
	NodeFlags,
	SyntaxKind,
	type NodeArray,
} from "@flint.fyi/typescript-language/native/ast";

import { ruleCreator } from "./ruleCreator.ts";

function hasDefaultModifier(
	modifiers: NodeArray<AST.ModifierLike> | undefined,
) {
	return modifiers?.some((mod) => mod.kind === SyntaxKind.DefaultKeyword);
}

function hasExportModifier(modifiers: NodeArray<AST.ModifierLike> | undefined) {
	return modifiers?.some((mod) => mod.kind === SyntaxKind.ExportKeyword);
}

// Overload signatures share one export with the declarations that follow them.
function isOverloadOfSameFunction(
	existing: AST.AnyNode,
	node: AST.AnyNode,
): boolean {
	return (
		existing.parent.kind === SyntaxKind.FunctionDeclaration &&
		!existing.parent.body &&
		node.parent.kind === SyntaxKind.FunctionDeclaration
	);
}

export default ruleCreator.createRule(typescriptLanguage, {
	about: {
		description: "Reports duplicate export names in a module.",
		id: "exportUniqueNames",
		presets: ["javascript"],
	},
	messages: {
		duplicateExport: {
			primary: "Duplicate export '{{ name }}' found.",
			secondary: [
				"Having multiple exports with the same name creates ambiguity about which value is exported.",
			],
			suggestions: ["Remove or rename one of the duplicate exports."],
		},
	},
	setup(context) {
		return {
			visitors: {
				SourceFile: (node, { sourceFile }) => {
					const exportedNames = new Map<string, AST.AnyNode>();

					function checkAndReportDuplicate(name: string, node: AST.AnyNode) {
						const existing = exportedNames.get(name);
						if (existing && isOverloadOfSameFunction(existing, node)) {
							exportedNames.set(name, node);
						} else if (existing) {
							context.report({
								data: { name },
								message: "duplicateExport",
								range: getTSNodeRange(node, sourceFile),
							});
						} else {
							exportedNames.set(name, node);
						}
					}

					function checkClassOrFunctionDeclaration(
						statement: AST.ClassDeclaration | AST.FunctionDeclaration,
					) {
						// JSDoc @overload tags are reparsed into function declarations that are still comments.
						if (statement.flags & NodeFlags.Reparsed) {
							return;
						}

						if (
							hasExportModifier(statement.modifiers) &&
							!hasDefaultModifier(statement.modifiers) &&
							statement.name
						) {
							checkAndReportDuplicate(statement.name.text, statement.name);
						}
					}

					function checkExportDeclaration(statement: AST.ExportDeclaration) {
						if (
							statement.exportClause?.kind === SyntaxKind.NamedExports &&
							!statement.isTypeOnly
						) {
							for (const specifier of statement.exportClause.elements) {
								if (specifier.isTypeOnly) {
									continue;
								}
								const exportedName = specifier.name.text;
								checkAndReportDuplicate(exportedName, specifier.name);
							}
						}
					}

					function checkVariableStatement(statement: AST.VariableStatement) {
						if (!hasExportModifier(statement.modifiers)) {
							return;
						}

						for (const declaration of statement.declarationList.declarations) {
							if (declaration.name.kind === SyntaxKind.Identifier) {
								checkAndReportDuplicate(
									declaration.name.text,
									declaration.name,
								);
							}
						}
					}

					for (const statement of node.statements) {
						switch (statement.kind) {
							case SyntaxKind.ClassDeclaration:
							case SyntaxKind.FunctionDeclaration:
								checkClassOrFunctionDeclaration(statement);
								break;

							case SyntaxKind.ExportDeclaration:
								checkExportDeclaration(statement);
								break;

							case SyntaxKind.VariableStatement:
								checkVariableStatement(statement);
								break;
						}
					}
				},
			},
		};
	},
});
