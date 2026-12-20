import type { Fix } from "@flint.fyi/core";
import { typescriptLanguage, type AST } from "@flint.fyi/typescript-language";
import {
	NodeFlags,
	SyntaxKind,
} from "@flint.fyi/typescript-language/native/ast";

import { ruleCreator } from "./ruleCreator.ts";

function createFix(
	node: AST.CatchClause,
	tryStatement: AST.TryStatement,
	sourceFile: AST.SourceFile,
): Fix {
	if (tryStatement.finallyBlock) {
		return {
			range: {
				begin: tryStatement.tryBlock.getEnd(),
				end: node.getEnd(),
			},
			text: "",
		};
	}

	const range = {
		begin: tryStatement.getStart(sourceFile),
		end: tryStatement.getEnd(),
	};

	const { statements } = tryStatement.tryBlock;
	const siblings = getSiblingStatements(tryStatement);

	if (!siblings || statements.some(isScopedDeclaration)) {
		return { range, text: tryStatement.tryBlock.getText(sourceFile) };
	}

	const index = siblings.indexOf(tryStatement);
	const previous = siblings[index - 1];
	const next = siblings[index + 1];
	const last = statements.at(-1);
	const prefix =
		startsWithContinuation(statements[0] ?? next, sourceFile) &&
		endsWithoutSemicolon(previous, sourceFile)
			? ";"
			: "";
	const suffix =
		startsWithContinuation(next, sourceFile) &&
		endsWithoutSemicolon(last, sourceFile)
			? ";"
			: "";

	return {
		range,
		text:
			prefix +
			sourceFile.text
				.slice(
					tryStatement.tryBlock.getStart(sourceFile) + 1,
					tryStatement.tryBlock.getEnd() - 1,
				)
				.trim() +
			suffix,
	};
}

function endsWithoutSemicolon(
	node: AST.Statement | undefined,
	sourceFile: AST.SourceFile,
): boolean {
	return !!node && !node.getText(sourceFile).endsWith(";");
}

function getSiblingStatements(
	node: AST.TryStatement,
): readonly AST.Statement[] | undefined {
	switch (node.parent.kind) {
		case SyntaxKind.Block:
		case SyntaxKind.CaseClause:
		case SyntaxKind.DefaultClause:
		case SyntaxKind.ModuleBlock:
		case SyntaxKind.SourceFile:
			return node.parent.statements;

		default:
			return undefined;
	}
}

function isScopedDeclaration(node: AST.Statement): boolean {
	switch (node.kind) {
		case SyntaxKind.ClassDeclaration:
		case SyntaxKind.EnumDeclaration:
		case SyntaxKind.FunctionDeclaration:
		case SyntaxKind.InterfaceDeclaration:
		case SyntaxKind.ModuleDeclaration:
		case SyntaxKind.TypeAliasDeclaration:
			return true;

		case SyntaxKind.VariableStatement:
			return !!(node.declarationList.flags & NodeFlags.BlockScoped);

		default:
			return false;
	}
}

function startsWithContinuation(
	node: AST.Statement | undefined,
	sourceFile: AST.SourceFile,
): boolean {
	return !!node && "([`+-/<".includes(node.getText(sourceFile).charAt(0));
}

export default ruleCreator.createRule(typescriptLanguage, {
	about: {
		description:
			"Reports catch clauses that only rethrow the caught error without modification.",
		id: "unnecessaryCatches",
		presets: ["logical", "logicalStrict"],
	},
	messages: {
		unnecessaryCatch: {
			primary:
				"This catch clause is unnecessary, as it only rethrows the exception without modification.",
			secondary: [
				"A catch clause that only rethrows the caught error adds no value and creates unnecessary code complexity.",
				"Removing such catch clauses allows errors to propagate naturally without the overhead of an unnecessary try-catch block.",
			],
			suggestions: [
				"Remove the try-catch block if the catch clause only rethrows the error, or add meaningful error handling logic to the catch clause.",
			],
		},
	},
	setup(context) {
		return {
			visitors: {
				CatchClause: (node, { sourceFile }) => {
					if (!node.variableDeclaration) {
						return;
					}

					const statements = node.block.statements;

					if (statements.length !== 1) {
						return;
					}

					// Confirmed by the length check above
					/* eslint-disable-next-line @typescript-eslint/no-non-null-assertion */
					const statement = statements[0]!;

					if (statement.kind !== SyntaxKind.ThrowStatement) {
						return;
					}

					const catchVariable = node.variableDeclaration.name;
					const thrownExpression = statement.expression;

					if (
						catchVariable.kind !== SyntaxKind.Identifier ||
						thrownExpression.kind !== SyntaxKind.Identifier
					) {
						return;
					}

					if (catchVariable.text !== thrownExpression.text) {
						return;
					}

					const range = {
						begin: node.getStart(sourceFile),
						end: node.getStart(sourceFile) + "catch".length,
					};
					const parent = node.parent;
					if (parent.kind !== SyntaxKind.TryStatement) {
						return;
					}

					context.report({
						fix: createFix(node, parent, sourceFile),
						message: "unnecessaryCatch",
						range,
					});
				},
			},
		};
	},
});
