import type ts from "typescript";
import { SyntaxKind } from "typescript";

import type * as AST from "../types/ast.ts";

/**
 * How tightly expressions bind, from loosest to tightest.
 * @see https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/Operator_precedence#table
 */
export const Precedence = {
	Additive: 10,
	Assignment: 1,
	BitwiseAnd: 6,
	BitwiseOr: 4,
	BitwiseXor: 5,
	Comma: 0,
	Equality: 7,
	Exponentiation: 12,
	LogicalAnd: 3,
	LogicalOr: 2,
	Member: 16,
	Multiplicative: 11,
	NewWithoutArguments: 15,
	Postfix: 14,
	Primary: 17,
	Relational: 8,
	Shift: 9,
	Unary: 13,
} as const;

export type Precedence = (typeof Precedence)[keyof typeof Precedence];

export function getPrecedence(expression: ts.Expression): Precedence {
	switch (expression.kind) {
		case SyntaxKind.ArrowFunction:
		case SyntaxKind.ConditionalExpression:
		case SyntaxKind.SpreadElement:
		case SyntaxKind.YieldExpression:
			return Precedence.Assignment;

		case SyntaxKind.AsExpression:
		case SyntaxKind.SatisfiesExpression:
			return Precedence.Relational;

		case SyntaxKind.AwaitExpression:
		case SyntaxKind.DeleteExpression:
		case SyntaxKind.PrefixUnaryExpression:
		case SyntaxKind.TypeAssertionExpression:
		case SyntaxKind.TypeOfExpression:
		case SyntaxKind.VoidExpression:
			return Precedence.Unary;

		case SyntaxKind.BinaryExpression:
			return getBinaryOperatorPrecedence(
				(expression as ts.BinaryExpression).operatorToken.kind,
			);

		case SyntaxKind.CallExpression:
		case SyntaxKind.ElementAccessExpression:
		case SyntaxKind.ExpressionWithTypeArguments:
		case SyntaxKind.MetaProperty:
		case SyntaxKind.NonNullExpression:
		case SyntaxKind.PropertyAccessExpression:
		case SyntaxKind.TaggedTemplateExpression:
			return Precedence.Member;

		case SyntaxKind.CommaListExpression:
			return Precedence.Comma;

		case SyntaxKind.NewExpression:
			return (expression as ts.NewExpression).arguments
				? Precedence.Member
				: Precedence.NewWithoutArguments;

		case SyntaxKind.PostfixUnaryExpression:
			return Precedence.Postfix;

		default:
			return Precedence.Primary;
	}
}

/**
 * Returns the text of `expression`, wrapped in parentheses if it binds more loosely than `minimum`,
 * the precedence of the position it will be placed in.
 */
export function wrapInParenthesesIfNeeded(
	expression: ts.Expression,
	minimum: Precedence,
	sourceFile: AST.SourceFile,
): string {
	const text = expression.getText(sourceFile);

	return getPrecedence(expression) < minimum ? `(${text})` : text;
}

function getBinaryOperatorPrecedence(operator: ts.BinaryOperator): Precedence {
	if (
		operator >= SyntaxKind.FirstAssignment &&
		operator <= SyntaxKind.LastAssignment
	) {
		return Precedence.Assignment;
	}

	switch (operator) {
		case SyntaxKind.AmpersandAmpersandToken:
			return Precedence.LogicalAnd;

		case SyntaxKind.AmpersandToken:
			return Precedence.BitwiseAnd;

		case SyntaxKind.AsteriskAsteriskToken:
			return Precedence.Exponentiation;

		case SyntaxKind.AsteriskToken:
		case SyntaxKind.PercentToken:
		case SyntaxKind.SlashToken:
			return Precedence.Multiplicative;

		case SyntaxKind.BarBarToken:
		case SyntaxKind.QuestionQuestionToken:
			return Precedence.LogicalOr;

		case SyntaxKind.BarToken:
			return Precedence.BitwiseOr;

		case SyntaxKind.CaretToken:
			return Precedence.BitwiseXor;

		case SyntaxKind.CommaToken:
			return Precedence.Comma;

		case SyntaxKind.EqualsEqualsEqualsToken:
		case SyntaxKind.EqualsEqualsToken:
		case SyntaxKind.ExclamationEqualsEqualsToken:
		case SyntaxKind.ExclamationEqualsToken:
			return Precedence.Equality;

		case SyntaxKind.GreaterThanGreaterThanGreaterThanToken:
		case SyntaxKind.GreaterThanGreaterThanToken:
		case SyntaxKind.LessThanLessThanToken:
			return Precedence.Shift;

		case SyntaxKind.MinusToken:
		case SyntaxKind.PlusToken:
			return Precedence.Additive;

		default:
			return Precedence.Relational;
	}
}
