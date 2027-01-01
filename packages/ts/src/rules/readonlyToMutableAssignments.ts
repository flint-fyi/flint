import * as tsutils from "ts-api-utils";
import ts, { SyntaxKind } from "typescript";
import { z } from "zod/v4";

import {
	getTSNodeRange,
	typescriptLanguage,
	type AST,
	type Checker,
	type TypeScriptFileServices,
} from "@flint.fyi/typescript-language";

import { ruleCreator } from "./ruleCreator.ts";
import {
	getReadonlyViolation,
	type ReadonlyViolation,
	type ReadonlyViolationOptions,
} from "./utils/getReadonlyViolation.ts";

interface FileServices extends TypeScriptFileServices {
	options: RuleOptions;
}

interface FlowingValue {
	node: AST.Expression;
	nonNullable: boolean;
}

type HeritageNode =
	AST.ClassDeclaration | AST.ClassExpression | AST.InterfaceDeclaration;

interface RuleOptions {
	invariantArrays: boolean;
	strictMethodParameters: boolean;
}

export default ruleCreator.createRule(typescriptLanguage, {
	about: {
		description:
			"Reports values with readonly properties flowing into types where those properties are mutable.",
		id: "readonlyToMutableAssignments",
	},
	messages: {
		readonlyIndexSignature: {
			primary:
				"The `{{ key }}` index signature is readonly in `{{ source }}` but mutable in `{{ target }}`.",
			secondary: [
				"TypeScript allows a readonly index signature to satisfy a mutable one.",
				"Code holding the mutable type can then modify entries that were declared readonly.",
			],
			suggestions: [
				"Mark the receiving index signature as readonly.",
				"Otherwise, pass a mutable copy of the value.",
			],
		},
		readonlyMappedType: {
			primary:
				"Properties that are readonly in `{{ source }}` are mutable in `{{ target }}`.",
			secondary: [
				"TypeScript allows a mapped type with readonly properties to satisfy a type whose properties are mutable.",
				"Code holding the mutable type can then modify properties that were declared readonly.",
			],
			suggestions: [
				"Mark the receiving type's properties as readonly, such as with `Readonly<T>`.",
				"Otherwise, pass a mutable copy of the value.",
			],
		},
		readonlyProperty: {
			primary:
				"Property `{{ property }}` is readonly in `{{ source }}` but mutable in `{{ target }}`.",
			secondary: [
				"TypeScript allows a readonly property to satisfy a mutable one.",
				"Code holding the mutable type can then modify a property that was declared readonly.",
			],
			suggestions: [
				"Mark the receiving property as readonly.",
				"Otherwise, pass a mutable copy of the value.",
			],
		},
	},
	options: {
		invariantArrays: z
			.boolean()
			.default(false)
			.describe(
				"Whether to also report mutable arrays and tuples whose elements are mutable in the source but readonly in the target.",
			),
		strictMethodParameters: z
			.boolean()
			.default(false)
			.describe(
				"Whether to compare method parameters contravariantly under `strictFunctionTypes`, like function type parameters.",
			),
	},
	setup(context) {
		function checkHeritage(node: HeritageNode, services: FileServices): void {
			const { sourceFile, typeChecker } = services;
			if (!node.heritageClauses) {
				return;
			}

			const symbol = node.name
				? typeChecker.getSymbolAtLocation(node.name)
				: typeChecker.getTypeAtLocation(node).getSymbol();
			if (!symbol) {
				return;
			}

			const instanceType = typeChecker.getDeclaredTypeOfSymbol(symbol);
			const options = getViolationOptions(services);

			for (const clause of node.heritageClauses) {
				for (const heritageType of clause.types) {
					const baseType = typeChecker.getTypeAtLocation(heritageType);
					const violation =
						getViolation(instanceType, baseType, typeChecker, options) ??
						(node.kind !== SyntaxKind.InterfaceDeclaration &&
						clause.token === SyntaxKind.ExtendsKeyword
							? getViolation(
									typeChecker.getTypeOfSymbol(symbol),
									typeChecker.getTypeAtLocation(heritageType.expression),
									typeChecker,
									{ ...options, ignoreSignatures: true },
								)
							: undefined);

					if (violation) {
						report(
							violation,
							findMemberName(node, violation) ?? heritageType,
							sourceFile,
							typeChecker,
						);
					}
				}
			}
		}

		function checkValue(node: AST.Expression, services: FileServices): void {
			const { sourceFile, typeChecker } = services;
			const values = collectValues(node, []).flatMap(
				({ node: value, nonNullable }) => {
					if (isPrimitiveLiteral(value)) {
						return [];
					}

					const type = typeChecker.getTypeAtLocation(value);
					const sourceType = nonNullable
						? typeChecker.getNonNullableType(type)
						: type;
					return canHoldReadonly(sourceType) ? [{ sourceType, value }] : [];
				},
			);
			if (!values.length) {
				return;
			}

			const target = typeChecker.getContextualType(node);
			if (!target) {
				return;
			}

			const options = getViolationOptions(services);

			for (const { sourceType, value } of values) {
				const violation = getViolation(
					sourceType,
					target,
					typeChecker,
					options,
				);
				if (violation) {
					report(
						violation,
						findReportNode(value, violation),
						sourceFile,
						typeChecker,
					);
				}
			}
		}

		function report(
			violation: ReadonlyViolation,
			node: ts.Node,
			sourceFile: AST.SourceFile,
			typeChecker: Checker,
		): void {
			const source = typeChecker.typeToString(violation.source);
			const target = typeChecker.typeToString(violation.target);
			const range = getTSNodeRange(node, sourceFile);

			switch (violation.kind) {
				case "indexSignature":
					context.report({
						data: {
							key: typeChecker.typeToString(violation.keyType),
							source,
							target,
						},
						message: "readonlyIndexSignature",
						range,
					});
					break;

				case "mappedType":
					context.report({
						data: { source, target },
						message: "readonlyMappedType",
						range,
					});
					break;

				case "property":
					context.report({
						data: { property: violation.property.name, source, target },
						message: "readonlyProperty",
						range,
					});
					break;
			}
		}

		function checkVariableLike(
			node:
				| AST.ParameterDeclaration
				| AST.PropertyDeclaration
				| AST.VariableDeclaration,
			services: FileServices,
		): void {
			// Without a type annotation, a binding pattern's contextual type comes from the pattern itself.
			if (
				node.initializer &&
				(node.type !== undefined || node.name.kind === SyntaxKind.Identifier)
			) {
				checkValue(node.initializer, services);
			}
		}

		return {
			visitors: {
				ArrowFunction: (node, services) => {
					if (node.body.kind !== SyntaxKind.Block) {
						checkValue(node.body, services);
					}
				},
				BinaryExpression: (node, services) => {
					if (
						node.operatorToken.kind === SyntaxKind.EqualsToken &&
						node.left.kind !== SyntaxKind.ArrayLiteralExpression &&
						node.left.kind !== SyntaxKind.ObjectLiteralExpression
					) {
						checkValue(node.right, services);
					}
				},
				CallExpression: (node, services) => {
					checkArguments(node.arguments, services);
				},
				ClassDeclaration: checkHeritage,
				ClassExpression: checkHeritage,
				InterfaceDeclaration: checkHeritage,
				JsxAttribute: (node, services) => {
					if (
						node.initializer?.kind === SyntaxKind.JsxExpression &&
						node.initializer.expression
					) {
						checkValue(node.initializer.expression, services);
					}
				},
				NewExpression: (node, services) => {
					if (node.arguments) {
						checkArguments(node.arguments, services);
					}
				},
				Parameter: checkVariableLike,
				PropertyDeclaration: checkVariableLike,
				ReturnStatement: (node, services) => {
					if (node.expression) {
						checkValue(node.expression, services);
					}
				},
				SatisfiesExpression: (node, services) => {
					checkValue(node.expression, services);
				},
				VariableDeclaration: checkVariableLike,
				YieldExpression: (node, services) => {
					if (node.expression) {
						checkValue(node.expression, services);
					}
				},
			},
		};

		function checkArguments(
			argumentNodes: ts.NodeArray<AST.Expression>,
			services: FileServices,
		): void {
			for (const argument of argumentNodes) {
				if (argument.kind !== SyntaxKind.SpreadElement) {
					checkValue(argument, services);
				}
			}
		}
	},
});

/**
 * Numbers, booleans, and nullish values have no readonly members, unlike strings' `length` or symbols' `description`.
 */
function canHoldReadonly(type: ts.Type): boolean {
	return tsutils
		.unionConstituents(type)
		.some(
			(constituent) =>
				!(
					constituent.flags &
					(ts.TypeFlags.Any |
						ts.TypeFlags.BooleanLike |
						ts.TypeFlags.Never |
						ts.TypeFlags.Null |
						ts.TypeFlags.NumberLike |
						ts.TypeFlags.Undefined |
						ts.TypeFlags.Unknown |
						ts.TypeFlags.Void)
				),
		);
}

/**
 * Finds the expressions whose values flow through to a contextually typed position.
 * Values guarded by `??`, `||`, or `!` flow through without their nullish types.
 */
function collectValues(
	node: AST.Expression,
	values: FlowingValue[],
	nonNullable = false,
): FlowingValue[] {
	switch (node.kind) {
		case SyntaxKind.AsExpression:
		case SyntaxKind.TypeAssertionExpression:
			if (ts.isConstTypeReference(node.type)) {
				return collectValues(node.expression, values, nonNullable);
			}
			break;

		case SyntaxKind.BinaryExpression:
			switch (node.operatorToken.kind) {
				case SyntaxKind.AmpersandAmpersandToken:
				case SyntaxKind.CommaToken:
					return collectValues(node.right, values, nonNullable);

				case SyntaxKind.BarBarToken:
				case SyntaxKind.QuestionQuestionToken:
					collectValues(node.left, values, true);
					return collectValues(node.right, values, nonNullable);
			}
			break;

		case SyntaxKind.ConditionalExpression:
			collectValues(node.whenTrue, values, nonNullable);
			return collectValues(node.whenFalse, values, nonNullable);

		case SyntaxKind.NonNullExpression:
			return collectValues(node.expression, values, true);

		case SyntaxKind.ParenthesizedExpression:
			return collectValues(node.expression, values, nonNullable);
	}

	values.push({ node, nonNullable });
	return values;
}

function findMemberName(
	node: HeritageNode,
	violation: ReadonlyViolation,
): ts.Node | undefined {
	const name =
		violation.path[0] ??
		(violation.kind === "property" ? violation.property.name : undefined);

	return (node.members as ts.NodeArray<ts.ClassElement | ts.TypeElement>).find(
		(member) => member.name && getPropertyNameText(member.name) === name,
	)?.name;
}

/**
 * Narrows a report on an object literal down to the member holding the readonly value.
 */
function findReportNode(
	node: AST.Expression,
	violation: ReadonlyViolation,
): ts.Node {
	let current: ts.Node = node;
	const names =
		violation.kind === "property"
			? [...violation.path, violation.property.name]
			: violation.path;

	for (const name of names) {
		if (current.kind !== SyntaxKind.ObjectLiteralExpression) {
			break;
		}

		const member = (current as ts.ObjectLiteralExpression).properties.find(
			(property) =>
				property.name && getPropertyNameText(property.name) === name,
		);
		if (!member) {
			break;
		}

		if (member.kind !== SyntaxKind.PropertyAssignment) {
			return member;
		}

		const [value, ...otherValues] = collectValues(
			member.initializer as AST.Expression,
			[],
		);
		if (!value || otherValues.length) {
			return member;
		}

		current = value.node;
	}

	return current;
}

function getPropertyNameText(name: ts.PropertyName): string | undefined {
	switch (name.kind) {
		case SyntaxKind.Identifier:
		case SyntaxKind.NumericLiteral:
		case SyntaxKind.StringLiteral:
			return name.text;
		default:
			return undefined;
	}
}

function getViolation(
	source: ts.Type,
	target: ts.Type,
	typeChecker: Checker,
	options: ReadonlyViolationOptions,
): ReadonlyViolation | undefined {
	if (source === target) {
		return undefined;
	}

	// The walk is cached and usually finds nothing, so it runs before the costlier assignability check.
	const violation = getReadonlyViolation(source, target, typeChecker, options);
	return violation && typeChecker.isTypeAssignableTo(source, target)
		? violation
		: undefined;
}

/**
 * Literals of primitive types have no readonly members, so their types need not be computed.
 */
function getViolationOptions({
	options,
	program,
}: FileServices): ReadonlyViolationOptions {
	const compilerOptions = program.getCompilerOptions();
	return {
		invariantArrays: options.invariantArrays,
		strictFunctionTypes:
			compilerOptions.strictFunctionTypes ?? compilerOptions.strict !== false,
		strictMethodParameters: options.strictMethodParameters,
	};
}

function isPrimitiveLiteral(node: AST.Expression): boolean {
	switch (node.kind) {
		case SyntaxKind.BigIntLiteral:
		case SyntaxKind.FalseKeyword:
		case SyntaxKind.NoSubstitutionTemplateLiteral:
		case SyntaxKind.NullKeyword:
		case SyntaxKind.NumericLiteral:
		case SyntaxKind.StringLiteral:
		case SyntaxKind.TemplateExpression:
		case SyntaxKind.TrueKeyword:
			return true;
		default:
			return false;
	}
}
