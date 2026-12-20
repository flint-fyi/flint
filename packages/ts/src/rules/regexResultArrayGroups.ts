import { parseRegExpLiteral, visitRegExpAST } from "@eslint-community/regexpp";
import type {
	CapturingGroup,
	RegExpLiteral,
} from "@eslint-community/regexpp/ast";

import {
	forEachChild,
	getTSNodeRange,
	typescriptLanguage,
	type AST,
	type TypeScriptFileServices,
} from "@flint.fyi/typescript-language";
import {
	NodeFlags,
	SyntaxKind,
} from "@flint.fyi/typescript-language/native/ast";
import {
	SymbolFlags,
	TypeFlags,
	type Symbol,
	type Type,
} from "@flint.fyi/typescript-language/native/sync";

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
	symbol: Symbol,
	{ sourceFile, typeChecker }: TypeScriptFileServices,
) {
	const assignments: AST.BinaryExpression[] = [];

	function visit(node: AST.Node) {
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
	services: TypeScriptFileServices,
) {
	const unwrapped = skipParentheses(node);

	if (unwrapped.kind === SyntaxKind.Identifier) {
		const symbol = services.typeChecker.getSymbolAtLocation(unwrapped);
		if (symbol) {
			const resolvedSymbol =
				symbol.flags & SymbolFlags.Alias
					? services.typeChecker.getAliasedSymbol(symbol)
					: symbol;
			return getRegexInfoFromSymbol(resolvedSymbol, services);
		}
	}

	if (unwrapped.kind === SyntaxKind.CallExpression) {
		const regexInfo = getRegexFromCall(unwrapped, services);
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
		return getNamedGroupsFromExpression(unwrapped.expression, services);
	}

	return;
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
	if (!(objectType.flags & TypeFlags.StringLike)) {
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
	if (!(objectType.flags & TypeFlags.StringLike)) {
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
		if (construction) {
			return {
				flags: construction.flags,
				pattern: construction.pattern.replaceAll("\\\\", "\\"),
			};
		}
	}

	if (unwrapped.kind === SyntaxKind.Identifier) {
		const symbol = services.typeChecker.getSymbolAtLocation(unwrapped);
		if (symbol?.declarations.length) {
			for (const declarationHandle of symbol.declarations) {
				const declaration = declarationHandle.resolve() as
					AST.Declaration | undefined;
				if (!declaration) {
					continue;
				}
				if (
					declaration.kind === SyntaxKind.VariableDeclaration &&
					declaration.initializer
				) {
					return getRegexInfoFromExpression(declaration.initializer, services);
				}
			}
		}
	}

	return;
}

function getRegexInfoFromSymbol(
	symbol: Symbol,
	services: TypeScriptFileServices,
) {
	if (symbol.declarations.length) {
		for (const declarationHandle of symbol.declarations) {
			const declaration = declarationHandle.resolve() as
				AST.Declaration | undefined;
			if (!declaration) {
				continue;
			}
			if (
				declaration.kind === SyntaxKind.VariableDeclaration &&
				declaration.initializer
			) {
				const callExpression = extractCallExpression(declaration.initializer);
				if (callExpression) {
					const regexInfo = getRegexFromCall(callExpression, services);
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

	const assignments = findAssignmentsToSymbol(symbol, services);
	for (const assignment of assignments) {
		const callExpression = extractCallExpression(assignment.right);
		if (callExpression) {
			const regexInfo = getRegexFromCall(callExpression, services);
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

function isAnyType(type: Type): boolean {
	return (type.flags & TypeFlags.Any) !== 0;
}

function isRegExpExecArrayOrRegExpMatchArray(type: Type): boolean {
	const symbol = type.getSymbol();
	if (symbol) {
		const name = symbol.name;
		if (name === "RegExpExecArray" || name === "RegExpMatchArray") {
			return true;
		}
	}

	if (type.isUnionType() || type.isIntersectionType()) {
		return type
			.getTypes()
			.every(
				(constituent) =>
					isRegExpExecArrayOrRegExpMatchArray(constituent) ||
					(constituent.flags & TypeFlags.Null) !== 0 ||
					(constituent.flags & TypeFlags.Undefined) !== 0,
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

					const object = skipParentheses(node.expression);
					const objectType = typeChecker.getTypeAtLocation(object);

					if (isAnyType(objectType)) {
						return;
					}

					if (!isRegExpExecArrayOrRegExpMatchArray(objectType)) {
						return;
					}

					const namedGroups = getNamedGroupsFromExpression(object, services);
					if (!namedGroups) {
						return;
					}

					const namedGroup = namedGroups.find((group) => group.index === index);
					if (!namedGroup) {
						return;
					}

					const isJavaScriptFile =
						(sourceFile.flags & NodeFlags.JavaScriptFile) !== 0;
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
