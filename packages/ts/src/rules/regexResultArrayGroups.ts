import { parseRegExpLiteral, visitRegExpAST } from "@eslint-community/regexpp";
import type {
	CapturingGroup,
	RegExpLiteral,
} from "@eslint-community/regexpp/ast";
import ts, { SyntaxKind } from "typescript";

import {
	forEachChild,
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

function findAssignmentsToSymbol(
	symbol: ts.Symbol,
	sourceFile: AST.SourceFile,
	typeChecker: Checker,
) {
	const assignments: AST.BinaryExpression[] = [];

	function visit(node: AST.AnyNode) {
		if (
			node.kind === SyntaxKind.BinaryExpression &&
			node.operatorToken.kind === SyntaxKind.EqualsToken &&
			node.left.kind === SyntaxKind.Identifier
		) {
			const leftSymbol = typeChecker.getSymbolAtLocation(node.left);
			if (leftSymbol === symbol) {
				assignments.push(node);
			}
		}
		forEachChild(node, visit);
	}

	visit(sourceFile);

	return assignments;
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

function getNamedGroupsFromExpression(
	node: AST.Expression,
	typeChecker: Checker,
	sourceFile: AST.SourceFile,
) {
	const unwrapped = skipParentheses(node);

	if (unwrapped.kind === SyntaxKind.Identifier) {
		const symbol = typeChecker.getSymbolAtLocation(unwrapped);
		if (symbol) {
			const resolvedSymbol =
				symbol.flags & ts.SymbolFlags.Alias
					? typeChecker.getAliasedSymbol(symbol)
					: symbol;
			return getRegexInfoFromSymbol(resolvedSymbol, typeChecker, sourceFile);
		}
	}

	if (unwrapped.kind === SyntaxKind.CallExpression) {
		const regexInfo = getRegexFromCall(unwrapped, typeChecker, sourceFile);
		if (regexInfo) {
			const namedGroups = getNamedCapturingGroups(
				regexInfo.pattern,
				regexInfo.flags,
			);
			if (namedGroups.length) {
				return namedGroups;
			}
		}
	}

	if (
		unwrapped.kind === SyntaxKind.NonNullExpression ||
		unwrapped.kind === SyntaxKind.AsExpression ||
		unwrapped.kind === SyntaxKind.TypeAssertionExpression
	) {
		return getNamedGroupsFromExpression(
			unwrapped.expression,
			typeChecker,
			sourceFile,
		);
	}

	return;
}

function getRegexFromCall(
	node: AST.CallExpression,
	typeChecker: Checker,
	sourceFile: AST.SourceFile,
) {
	return (
		getRegexFromExecCall(node, typeChecker, sourceFile) ??
		getRegexFromMatchCall(node, typeChecker, sourceFile) ??
		getRegexFromMatchAllCall(node, typeChecker, sourceFile)
	);
}

function getRegexFromExecCall(
	node: AST.CallExpression,
	typeChecker: Checker,
	sourceFile: AST.SourceFile,
) {
	if (node.expression.kind !== SyntaxKind.PropertyAccessExpression) {
		return;
	}

	if (node.expression.name.text !== "exec" || node.arguments.length !== 1) {
		return;
	}

	const regexObject = node.expression.expression;
	return getRegexInfoFromExpression(regexObject, typeChecker, sourceFile);
}

function getRegexFromMatchAllCall(
	node: AST.CallExpression,
	typeChecker: Checker,
	sourceFile: AST.SourceFile,
) {
	if (node.expression.kind !== SyntaxKind.PropertyAccessExpression) {
		return;
	}

	if (node.expression.name.text !== "matchAll" || node.arguments.length !== 1) {
		return;
	}

	const objectType = typeChecker.getTypeAtLocation(node.expression.expression);
	if (!(objectType.flags & ts.TypeFlags.StringLike)) {
		return;
	}

	// eslint-disable-next-line @typescript-eslint/no-non-null-assertion
	const regexArg = node.arguments[0]!;

	return getRegexInfoFromExpression(regexArg, typeChecker, sourceFile);
}

function getRegexFromMatchCall(
	node: AST.CallExpression,
	typeChecker: Checker,
	sourceFile: AST.SourceFile,
) {
	if (
		node.expression.kind !== SyntaxKind.PropertyAccessExpression ||
		node.expression.name.text !== "match" ||
		node.arguments.length !== 1
	) {
		return;
	}

	const objectType = typeChecker.getTypeAtLocation(node.expression.expression);
	if (!(objectType.flags & ts.TypeFlags.StringLike)) {
		return;
	}

	// eslint-disable-next-line @typescript-eslint/no-non-null-assertion
	const regexArg = node.arguments[0]!;

	const info = getRegexInfoFromExpression(regexArg, typeChecker, sourceFile);
	if (info?.flags.includes("g")) {
		return;
	}

	return info;
}

function getRegexInfoFromExpression(
	node: AST.Expression,
	typeChecker: Checker,
	sourceFile: AST.SourceFile,
) {
	const unwrapped = skipParentheses(node);

	if (unwrapped.kind === SyntaxKind.RegularExpressionLiteral) {
		return getRegExpLiteralDetails(unwrapped, { sourceFile });
	}

	if (
		unwrapped.kind === SyntaxKind.CallExpression ||
		unwrapped.kind === SyntaxKind.NewExpression
	) {
		const construction = getRegExpConstruction(unwrapped, {
			sourceFile,
			typeChecker,
		} as TypeScriptFileServices);
		if (construction) {
			return {
				flags: construction.flags,
				pattern: construction.pattern.replaceAll("\\\\", "\\"),
			};
		}
	}

	if (unwrapped.kind === SyntaxKind.Identifier) {
		const symbol = typeChecker.getSymbolAtLocation(unwrapped);
		if (symbol) {
			const declarations = symbol.getDeclarations() as
				AST.AnyNode[] | undefined;
			if (declarations) {
				for (const declaration of declarations) {
					if (
						declaration.kind === SyntaxKind.VariableDeclaration &&
						declaration.initializer
					) {
						return getRegexInfoFromExpression(
							declaration.initializer,
							typeChecker,
							sourceFile,
						);
					}
				}
			}
		}
	}

	return;
}

function getRegexInfoFromSymbol(
	symbol: ts.Symbol,
	typeChecker: Checker,
	sourceFile: AST.SourceFile,
) {
	const declarations = symbol.getDeclarations() as AST.AnyNode[] | undefined;

	if (declarations) {
		for (const declaration of declarations) {
			if (
				declaration.kind === SyntaxKind.VariableDeclaration &&
				declaration.initializer
			) {
				const callExpression = extractCallExpression(declaration.initializer);
				if (callExpression) {
					const regexInfo = getRegexFromCall(
						callExpression,
						typeChecker,
						sourceFile,
					);
					if (regexInfo) {
						const namedGroups = getNamedCapturingGroups(
							regexInfo.pattern,
							regexInfo.flags,
						);
						if (namedGroups.length) {
							return namedGroups;
						}
					}
				}
			}
		}
	}

	const assignments = findAssignmentsToSymbol(symbol, sourceFile, typeChecker);
	for (const assignment of assignments) {
		const callExpression = extractCallExpression(assignment.right);
		if (callExpression) {
			const regexInfo = getRegexFromCall(
				callExpression,
				typeChecker,
				sourceFile,
			);
			if (regexInfo) {
				const namedGroups = getNamedCapturingGroups(
					regexInfo.pattern,
					regexInfo.flags,
				);
				if (namedGroups.length) {
					return namedGroups;
				}
			}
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
				ElementAccessExpression: (node, { sourceFile, typeChecker }) => {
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
					const namedGroups = getNamedGroupsFromExpression(
						object,
						typeChecker,
						sourceFile,
					);
					if (!namedGroups) {
						return;
					}

					const namedGroup = namedGroups.find((group) => group.index === index);
					if (!namedGroup) {
						return;
					}

					const isJavaScriptFile =
						(sourceFile.flags & ts.NodeFlags.JavaScriptFile) !== 0;
					const access = `${isJavaScriptFile ? "groups" : "groups!"}.${namedGroup.name}`;
					const change = {
						range: getTSNodeRange(node, sourceFile),
						text: `${object.getText(sourceFile)}${node.questionDotToken ? "?" : ""}.${access}`,
					};

					context.report({
						data: {
							access,
							name: namedGroup.name,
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
