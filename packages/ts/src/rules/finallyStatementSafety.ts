import {
	getFirstTokenInRange,
	typescriptLanguage,
	type AST,
} from "@flint.fyi/typescript-language";
import { SyntaxKind } from "@flint.fyi/typescript-language/native/ast";
import { nullThrows } from "@flint.fyi/utils";

import { ruleCreator } from "./ruleCreator.ts";

export default ruleCreator.createRule(typescriptLanguage, {
	about: {
		description:
			"Reports control flow statements in `finally` blocks that can override control flow in `try`/`catch` blocks.",
		id: "finallyStatementSafety",
		presets: ["logical", "logicalStrict"],
	},
	messages: {
		unsafeFinally: {
			primary:
				"Control flow statements in `finally` blocks misleadingly override control flow from `try`/`catch` blocks.",
			secondary: [
				"Control flow statements like `break`, `continue`, `return`, and `throw` in finally blocks can override control flow statements in the try or catch blocks.",
				"This can lead to unexpected behavior, as the `finally` block will execute regardless of what happens in `try`/`catch`, and its control flow takes precedence.",
			],
			suggestions: [
				"Move the control flow statement out of the `finally` block.",
				"Remove the control flow statement if the `finally` block is only used for cleanup operations.",
			],
		},
	},
	setup(context) {
		return {
			visitors: {
				TryStatement: (node, { sourceFile }) => {
					if (!node.finallyBlock) {
						return;
					}

					function checkStatement(statement: AST.Statement): void {
						if (
							statement.kind === SyntaxKind.ReturnStatement ||
							statement.kind === SyntaxKind.ThrowStatement ||
							statement.kind === SyntaxKind.BreakStatement ||
							statement.kind === SyntaxKind.ContinueStatement
						) {
							const statementStart = statement.getStart(sourceFile);
							context.report({
								message: "unsafeFinally",
								range: nullThrows(
									getFirstTokenInRange(
										sourceFile,
										statementStart,
										statement.getEnd(),
									),
									"A statement is expected to start with a token",
								),
							});
						}

						switch (statement.kind) {
							case SyntaxKind.Block: {
								for (const child of statement.statements) {
									checkStatement(child);
								}

								break;
							}
							case SyntaxKind.IfStatement: {
								checkStatement(statement.thenStatement);
								if (statement.elseStatement) {
									checkStatement(statement.elseStatement);
								}

								break;
							}
							case SyntaxKind.LabeledStatement: {
								checkStatement(statement.statement);

								break;
							}
							case SyntaxKind.SwitchStatement: {
								for (const clause of statement.caseBlock.clauses) {
									for (const child of clause.statements) {
										checkStatement(child);
									}
								}

								break;
							}
						}
					}

					checkStatement(node.finallyBlock);
				},
			},
		};
	},
});
