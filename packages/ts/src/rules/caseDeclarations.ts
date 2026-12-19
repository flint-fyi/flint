import type ts from "typescript";
import { SyntaxKind } from "typescript";

import {
	getTSNodeRange,
	isBlockScopedDeclaration,
	typescriptLanguage,
	type AST,
	type TypeScriptFileServices,
} from "@flint.fyi/typescript-language";

import { ruleCreator } from "./ruleCreator.ts";

export default ruleCreator.createRule(typescriptLanguage, {
	about: {
		description:
			"Reports lexical declarations in case clauses without wrapping them in blocks.",
		id: "caseDeclarations",
		presets: ["javascript"],
	},
	messages: {
		unexpectedLexicalDeclaration: {
			primary:
				"Variables declared in case clauses without braces leak into the surrounding scope.",
			secondary: [
				"Lexical declarations (let, const, function, class) are scoped to the entire switch statement, not just the case clause where they are declared.",
				"This can lead to unexpected behavior when the same variable name is used in multiple case clauses, as they will conflict in the same scope.",
			],
			suggestions: [
				"Wrap the case clause contents in curly braces {} to create a block scope.",
			],
		},
	},
	setup(context) {
		function getLexicalDeclaration(
			statements: ts.NodeArray<AST.Statement>,
			sourceFile: AST.SourceFile,
		): ts.Node | undefined {
			const statement = statements.find(
				(statement) =>
					isBlockScopedDeclaration(statement) &&
					statement.kind !== SyntaxKind.InterfaceDeclaration &&
					statement.kind !== SyntaxKind.TypeAliasDeclaration,
			);

			return statement?.kind === SyntaxKind.VariableStatement
				? statement.declarationList.getChildAt(0, sourceFile)
				: statement?.getChildAt(0, sourceFile);
		}

		function checkClause(
			node: AST.CaseClause | AST.DefaultClause,
			{ sourceFile }: TypeScriptFileServices,
		): void {
			const declarationNode = getLexicalDeclaration(
				node.statements,
				sourceFile,
			);
			if (declarationNode) {
				context.report({
					message: "unexpectedLexicalDeclaration",
					range: getTSNodeRange(declarationNode, sourceFile),
				});
			}
		}

		return {
			visitors: {
				CaseClause: checkClause,
				DefaultClause: checkClause,
			},
		};
	},
});
