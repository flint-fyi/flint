import type { PluginRuleAbout, Rule } from "@flint.fyi/core";
import {
	typescriptLanguage,
	type AST,
	type TypeScriptFileServices,
} from "@flint.fyi/typescript-language";
import {
	getLeadingCommentRanges,
	getTokenAtPosition,
	getTrailingCommentRanges,
	NodeFlags,
	SyntaxKind,
} from "@flint.fyi/typescript-language/native/ast";

import {
	ruleCreator,
	type VitestPreset,
	type VitestRuleAbout,
} from "./ruleCreator.ts";
import {
	parseVitestFunctionCall,
	type VitestFunctionCall,
} from "./utils/parseVitestFunctionCall.ts";

export interface StatementPaddingMatch {
	blockName: string;
	category: string;
}

export type StatementPaddingRule = Rule<
	PluginRuleAbout<VitestPreset>,
	"missingPadding",
	undefined
>;

export function createStatementPaddingRule(
	about: VitestRuleAbout,
	getStatementMatch: (
		statement: AST.AnyNode,
	) => StatementPaddingMatch | undefined,
	shouldRequirePadding: (
		previousMatch: StatementPaddingMatch | undefined,
		nextMatch: StatementPaddingMatch | undefined,
	) => boolean,
): StatementPaddingRule {
	return ruleCreator.createRule(typescriptLanguage, {
		about,
		messages: {
			missingPadding: {
				primary:
					"This statement should be separated from a neighboring `{{ blockName }}` block by a blank line.",
				secondary: [
					"Blank lines make `{{ blockName }}` blocks easier to scan alongside surrounding test statements.",
					"Except for a `{{ blockName }}` that's the last statement in its scope, prefer adding a blank line for visual padding.",
				],
				suggestions: ["Insert a blank line before this statement."],
			},
		},
		setup(context) {
			function getNodeLeadingContentStart(
				node: AST.AnyNode,
				sourceFile: AST.SourceFile,
			) {
				const leadingComments = getLeadingCommentRanges(
					sourceFile.text,
					node.getFullStart(),
				);

				return leadingComments?.[0]?.pos ?? node.getStart(sourceFile);
			}

			function getNodeReportRange(
				node: AST.AnyNode,
				sourceFile: AST.SourceFile,
			) {
				const firstToken = getTokenAtPosition(
					sourceFile,
					node.getStart(sourceFile),
				);

				return {
					begin: firstToken.getStart(sourceFile),
					end: firstToken.getEnd(),
				};
			}

			function getNodeTrailingContentEnd(
				node: AST.AnyNode,
				sourceFile: AST.SourceFile,
			) {
				const trailingComments = getTrailingCommentRanges(
					sourceFile.text,
					node.getEnd(),
				);
				const lastTrailingComment = trailingComments?.at(-1);
				if (!lastTrailingComment) {
					return node.getEnd();
				}

				const nodeEndLine = sourceFile.getLineAndCharacterOfPosition(
					node.getEnd(),
				).line;
				const trailingCommentLine = sourceFile.getLineAndCharacterOfPosition(
					lastTrailingComment.pos,
				).line;
				if (trailingCommentLine !== nodeEndLine) {
					return node.getEnd();
				}

				return lastTrailingComment.end;
			}

			function getPaddingFix(
				previous: AST.AnyNode,
				next: AST.AnyNode,
				sourceFile: AST.SourceFile,
			) {
				const previousEnd = getNodeTrailingContentEnd(previous, sourceFile);
				const nextStart = getNodeLeadingContentStart(next, sourceFile);
				const previousLine =
					sourceFile.getLineAndCharacterOfPosition(previousEnd).line;
				const nextLine =
					sourceFile.getLineAndCharacterOfPosition(nextStart).line;

				if (nextLine - previousLine > 1) {
					return;
				}

				return {
					range: {
						begin: previousEnd,
						end: previousEnd,
					},
					text: previousLine === nextLine ? "\n\n" : "\n",
				};
			}

			function checkStatements(
				node: AST.Block | AST.CaseClause | AST.DefaultClause | AST.SourceFile,
				{ sourceFile }: TypeScriptFileServices,
			) {
				// JSDoc tags such as @typedef are reparsed into statements that are still comments.
				const statements = node.statements.filter(
					(statement) => !(statement.flags & NodeFlags.Reparsed),
				);

				for (let index = 1; index < statements.length; index += 1) {
					// eslint-disable-next-line @typescript-eslint/no-non-null-assertion
					const previous = statements[index - 1]!;
					// eslint-disable-next-line @typescript-eslint/no-non-null-assertion
					const next = statements[index]!;
					const previousMatch = getStatementMatch(previous);
					const nextMatch = getStatementMatch(next);

					if (!shouldRequirePadding(previousMatch, nextMatch)) {
						continue;
					}

					const fix = getPaddingFix(previous, next, sourceFile);
					if (!fix) {
						continue;
					}

					context.report({
						data: {
							blockName:
								nextMatch?.blockName ?? previousMatch?.blockName ?? "vitest",
						},
						fix: [fix],
						message: "missingPadding",
						range: getNodeReportRange(next, sourceFile),
					});
				}
			}

			return {
				visitors: {
					Block: checkStatements,
					CaseClause: checkStatements,
					DefaultClause: checkStatements,
					SourceFile: checkStatements,
				},
			};
		},
	});
}

export function parseStatementVitestFunctionCall(
	statement: AST.AnyNode,
): undefined | VitestFunctionCall {
	const expression = getStatementExpression(statement);
	if (!expression) {
		return;
	}

	const call = unwrapAwaitAndParentheses(expression);
	if (call.kind !== SyntaxKind.CallExpression) {
		return;
	}

	return parseVitestFunctionCall(call);
}

function getStatementExpression(
	statement: AST.AnyNode,
): AST.Expression | undefined {
	if (statement.kind === SyntaxKind.ExpressionStatement) {
		return statement.expression;
	}

	if (statement.kind === SyntaxKind.LabeledStatement) {
		return getStatementExpression(statement.statement);
	}

	return undefined;
}

function unwrapAwaitAndParentheses(node: AST.Expression): AST.Expression {
	switch (node.kind) {
		case SyntaxKind.AwaitExpression:
		case SyntaxKind.ParenthesizedExpression:
			return unwrapAwaitAndParentheses(node.expression);

		default:
			return node;
	}
}
