import { parseRegExpLiteral, visitRegExpAST } from "@eslint-community/regexpp";
import type {
	CapturingGroup,
	RegExpLiteral,
} from "@eslint-community/regexpp/ast";
import ts, { SyntaxKind } from "typescript";

import {
	getModifyingReferences,
	getStaticStringValue,
	getTSNodeRange,
	typescriptLanguage,
	type AST,
	type Checker,
	type TypeScriptFileServices,
} from "@flint.fyi/typescript-language";

import { ruleCreator } from "./ruleCreator.ts";
import { getRegExpConstruction } from "./utils/getRegExpConstruction.ts";
import { getRegExpLiteralDetails } from "./utils/getRegExpLiteralDetails.ts";
import { skipParentheses } from "./utils/skipParentheses.ts";

interface NamedCapturingGroup {
	index: number;
	name: string;
}

function extractCallExpression(expression: AST.Expression) {
	const unwrapped = skipParentheses(expression);

	if (unwrapped.kind === SyntaxKind.CallExpression) {
		return unwrapped;
	}

	if (
		unwrapped.kind === SyntaxKind.NonNullExpression ||
		unwrapped.kind === SyntaxKind.AsExpression ||
		unwrapped.kind === SyntaxKind.TypeAssertionExpression
	) {
		return extractCallExpression(unwrapped.expression);
	}

	return;
}

function getAssignedExpressions(
	symbol: ts.Symbol,
	{ typeChecker }: TypeScriptFileServices,
) {
	const declarations = symbol.getDeclarations() as AST.AnyNode[] | undefined;
	const declaration = declarations?.[0];
	if (
		declarations?.length !== 1 ||
		declaration?.kind !== SyntaxKind.VariableDeclaration ||
		declaration.name.kind !== SyntaxKind.Identifier ||
		declaration.parent.parent.kind === SyntaxKind.ForOfStatement
	) {
		return;
	}

	const expressions = declaration.initializer ? [declaration.initializer] : [];

	for (const reference of getModifyingReferences(
		declaration.name,
		declaration.getSourceFile() as AST.SourceFile,
	)) {
		const { parent } = reference;
		if (
			parent.kind !== SyntaxKind.BinaryExpression ||
			parent.operatorToken.kind !== SyntaxKind.EqualsToken
		) {
			return;
		}

		expressions.push(parent.right);
	}

	return expressions.filter(
		(expression) =>
			!(
				typeChecker.getTypeAtLocation(expression).flags &
				(ts.TypeFlags.Null | ts.TypeFlags.Undefined)
			),
	);
}

function getNamedCapturingGroups(pattern: string, flags: string) {
	const groups: NamedCapturingGroup[] = [];

	let ast: RegExpLiteral;
	try {
		ast = parseRegExpLiteral(new RegExp(pattern, flags));
	} catch {
		return groups;
	}

	let index = 0;

	visitRegExpAST(ast, {
		onCapturingGroupEnter(node: CapturingGroup) {
			index++;
			if (node.name) {
				groups.push({ index, name: node.name });
			}
		},
	});

	return groups;
}

function getNamedGroupFromCall(
	node: AST.CallExpression,
	index: number,
	services: TypeScriptFileServices,
) {
	const regexInfo = getRegexFromCall(node, services);
	if (!regexInfo) {
		return;
	}

	return getNamedCapturingGroups(regexInfo.pattern, regexInfo.flags).find(
		(group) => group.index === index,
	)?.name;
}

function getNamedGroupFromExpression(
	node: AST.Expression,
	index: number,
	services: TypeScriptFileServices,
): string | undefined {
	const unwrapped = skipParentheses(node);

	switch (unwrapped.kind) {
		case SyntaxKind.AsExpression:
		case SyntaxKind.NonNullExpression:
		case SyntaxKind.TypeAssertionExpression:
			return getNamedGroupFromExpression(unwrapped.expression, index, services);

		case SyntaxKind.CallExpression:
			return getNamedGroupFromCall(unwrapped, index, services);

		case SyntaxKind.Identifier: {
			const symbol = services.typeChecker.getSymbolAtLocation(unwrapped);
			return (
				symbol &&
				getNamedGroupFromSymbol(
					symbol.flags & ts.SymbolFlags.Alias
						? services.typeChecker.getAliasedSymbol(symbol)
						: symbol,
					index,
					services,
				)
			);
		}
	}

	return undefined;
}

function getNamedGroupFromSymbol(
	symbol: ts.Symbol,
	index: number,
	services: TypeScriptFileServices,
) {
	const names = getAssignedExpressions(symbol, services)?.map((expression) => {
		const callExpression = extractCallExpression(expression);
		return (
			callExpression && getNamedGroupFromCall(callExpression, index, services)
		);
	});

	return names?.every((name) => name === names[0]) ? names[0] : undefined;
}

function getRegexFromCall(
	node: AST.CallExpression,
	services: TypeScriptFileServices,
) {
	return (
		getRegexFromExecCall(node, services) ??
		getRegexFromMatchCall(node, services) ??
		getRegexFromMatchAllCall(node, services)
	);
}

function getRegexFromExecCall(
	node: AST.CallExpression,
	services: TypeScriptFileServices,
) {
	if (node.expression.kind !== SyntaxKind.PropertyAccessExpression) {
		return;
	}

	if (node.expression.name.text !== "exec" || node.arguments.length !== 1) {
		return;
	}

	const regexObject = node.expression.expression;
	return getRegexInfoFromExpression(regexObject, services);
}

function getRegexFromMatchAllCall(
	node: AST.CallExpression,
	services: TypeScriptFileServices,
) {
	if (node.expression.kind !== SyntaxKind.PropertyAccessExpression) {
		return;
	}

	if (node.expression.name.text !== "matchAll" || node.arguments.length !== 1) {
		return;
	}

	const objectType = services.typeChecker.getTypeAtLocation(
		node.expression.expression,
	);
	if (!(objectType.flags & ts.TypeFlags.StringLike)) {
		return;
	}

	// eslint-disable-next-line @typescript-eslint/no-non-null-assertion
	const regexArg = node.arguments[0]!;

	return getRegexInfoFromExpression(regexArg, services);
}

function getRegexFromMatchCall(
	node: AST.CallExpression,
	services: TypeScriptFileServices,
) {
	if (
		node.expression.kind !== SyntaxKind.PropertyAccessExpression ||
		node.expression.name.text !== "match" ||
		node.arguments.length !== 1
	) {
		return;
	}

	const objectType = services.typeChecker.getTypeAtLocation(
		node.expression.expression,
	);
	if (!(objectType.flags & ts.TypeFlags.StringLike)) {
		return;
	}

	// eslint-disable-next-line @typescript-eslint/no-non-null-assertion
	const regexArg = node.arguments[0]!;

	const info = getRegexInfoFromExpression(regexArg, services);
	if (info?.flags.includes("g")) {
		return;
	}

	return info;
}

function getRegexInfoFromExpression(
	node: AST.Expression,
	services: TypeScriptFileServices,
) {
	const unwrapped = skipParentheses(node);

	if (unwrapped.kind === SyntaxKind.RegularExpressionLiteral) {
		return getRegExpLiteralDetails(unwrapped, services);
	}

	if (
		unwrapped.kind === SyntaxKind.CallExpression ||
		unwrapped.kind === SyntaxKind.NewExpression
	) {
		const construction = getRegExpConstruction(unwrapped, services);
		if (!construction) {
			return;
		}

		const flagsArgument = construction.args[1];
		if (flagsArgument && getStaticStringValue(flagsArgument) === undefined) {
			return;
		}

		return { flags: construction.flags, pattern: construction.raw };
	}

	if (unwrapped.kind === SyntaxKind.Identifier) {
		const symbol = services.typeChecker.getSymbolAtLocation(unwrapped);
		const expressions = symbol && getAssignedExpressions(symbol, services);
		const expression = expressions?.[0];
		if (
			expressions?.length === 1 &&
			expression?.parent.kind === SyntaxKind.VariableDeclaration
		) {
			return getRegexInfoFromExpression(expression, services);
		}
	}

	return;
}

function isAnyType(type: ts.Type): boolean {
	return (type.flags & ts.TypeFlags.Any) !== 0;
}

function isRegExpExecArrayOrRegExpMatchArray(
	type: ts.Type,
	typeChecker: Checker,
): boolean {
	const symbol = type.getSymbol();
	if (symbol) {
		const name = symbol.getName();
		if (name === "RegExpExecArray" || name === "RegExpMatchArray") {
			return true;
		}
	}

	if (type.isUnionOrIntersection()) {
		return type.types.every(
			(constituent) =>
				isRegExpExecArrayOrRegExpMatchArray(constituent, typeChecker) ||
				(constituent.flags & ts.TypeFlags.Null) !== 0 ||
				(constituent.flags & ts.TypeFlags.Undefined) !== 0,
		);
	}

	return false;
}

export default ruleCreator.createRule(typescriptLanguage, {
	about: {
		description:
			"Reports indexed access on regex result arrays when named capturing groups should be used.",
		id: "regexResultArrayGroups",
		presets: ["stylisticStrict"],
	},
	messages: {
		preferGroups: {
			primary:
				"Use `.{{ access }}` instead of numeric index for the named capturing group '{{ name }}'.",
			secondary: [
				"When a regex has named capturing groups, accessing them by name is more readable and maintainable.",
				"Numeric indices are fragile and can break if the regex pattern is modified.",
			],
			suggestions: [
				"Replace the indexed access with `.{{ access }}`.",
				"Use the named capturing group syntax for better code clarity.",
			],
		},
	},
	setup(context) {
		return {
			visitors: {
				ElementAccessExpression: (node, services) => {
					const { sourceFile, typeChecker } = services;
					const argument = skipParentheses(node.argumentExpression);
					if (argument.kind !== SyntaxKind.NumericLiteral) {
						return;
					}

					const index = Number(argument.text);
					if (index <= 0 || !Number.isInteger(index)) {
						return;
					}

					const objectType = typeChecker.getTypeAtLocation(node.expression);

					if (isAnyType(objectType)) {
						return;
					}

					if (!isRegExpExecArrayOrRegExpMatchArray(objectType, typeChecker)) {
						return;
					}

					const object = skipParentheses(node.expression);
					const name = getNamedGroupFromExpression(object, index, services);
					if (!name) {
						return;
					}

					const isJavaScriptFile =
						(sourceFile.flags & ts.NodeFlags.JavaScriptFile) !== 0;
					const access = `${isJavaScriptFile ? "groups" : "groups!"}.${name}`;
					const change = {
						range: getTSNodeRange(node, sourceFile),
						text: `${object.getText(sourceFile)}${node.questionDotToken ? "?" : ""}.${access}`,
					};

					context.report({
						data: {
							access,
							name,
						},
						// JavaScript has no non-null assertion, so type-checked JS would report `groups` as possibly undefined:
						// https://github.com/microsoft/TypeScript/issues/23405
						...(isJavaScriptFile
							? { suggestions: [{ id: "useNamedGroup", ...change }] }
							: { fix: change }),
						message: "preferGroups",
						range: {
							begin: node.argumentExpression.getStart(sourceFile),
							end: node.getEnd(),
						},
					});
				},
			},
		};
	},
});
