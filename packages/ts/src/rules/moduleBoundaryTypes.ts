import ts, { SyntaxKind } from "typescript";

import {
	getTSNodeRange,
	typescriptLanguage,
	type AST,
	type Checker,
} from "@flint.fyi/typescript-language";

import { ruleCreator } from "./ruleCreator.ts";
import { forEachReturnStatement } from "./utils/forEachReturnStatement.ts";

type FunctionNode =
	| AST.ArrowFunction
	| AST.ConstructorDeclaration
	| AST.FunctionDeclaration
	| AST.FunctionExpression
	| AST.GetAccessorDeclaration
	| AST.MethodDeclaration
	| AST.SetAccessorDeclaration;

function getFunctionHead(
	node: FunctionNode,
	sourceFile: AST.SourceFile,
): ts.Node {
	if (node.kind === SyntaxKind.ArrowFunction) {
		return node.equalsGreaterThanToken;
	}

	return (
		node.name ??
		node
			.getChildren(sourceFile)
			.find((child) => child.kind === SyntaxKind.FunctionKeyword) ??
		node
	);
}

function getReturnedExpressions(
	node: FunctionNode,
): (AST.Expression | undefined)[] {
	if (!node.body) {
		return [];
	}

	if (node.body.kind !== SyntaxKind.Block) {
		return [node.body];
	}

	const expressions: (AST.Expression | undefined)[] = [];
	forEachReturnStatement(node.body as ts.Block, (statement) => {
		expressions.push(statement.expression as AST.Expression | undefined);
	});
	return expressions;
}

function getReturnedFunctions(
	node: FunctionNode,
	sourceFile: AST.SourceFile,
): FunctionNode[] | undefined {
	const functions: FunctionNode[] = [];

	for (const returned of getReturnedExpressions(node)) {
		const expression = returned && skipUntypedParentheses(returned, sourceFile);
		if (
			expression?.kind !== SyntaxKind.ArrowFunction &&
			expression?.kind !== SyntaxKind.FunctionExpression
		) {
			return undefined;
		}
		functions.push(expression);
	}

	return functions.length ? functions : undefined;
}

function hasJSDocType(node: ts.Node, sourceFile: AST.SourceFile): boolean {
	return (
		isJavaScriptFile(sourceFile) &&
		!!(ts.getJSDocType(node) ?? ts.getJSDocSatisfiesTag(node))
	);
}

function hasReturnType(
	node: FunctionNode,
	sourceFile: AST.SourceFile,
): boolean {
	return !!(
		node.type ??
		(isJavaScriptFile(sourceFile) ? ts.getJSDocReturnType(node) : undefined)
	);
}

function isJavaScriptFile(sourceFile: AST.SourceFile): boolean {
	return (sourceFile.flags & ts.NodeFlags.JavaScriptFile) !== 0;
}

function isPrivateMember(node: AST.ClassElement): boolean {
	return (
		node.name?.kind === SyntaxKind.PrivateIdentifier ||
		(ts.getCombinedModifierFlags(node) & ts.ModifierFlags.Private) !== 0
	);
}

function returnsConstAssertion(
	node: FunctionNode,
	sourceFile: AST.SourceFile,
): boolean {
	if (node.kind !== SyntaxKind.ArrowFunction) {
		return false;
	}

	let body = node.body;
	while (
		body.kind === SyntaxKind.SatisfiesExpression ||
		(body.kind === SyntaxKind.ParenthesizedExpression &&
			!hasJSDocType(body, sourceFile))
	) {
		body = body.expression;
	}

	const type =
		body.kind === SyntaxKind.ParenthesizedExpression
			? ts.getJSDocType(body)
			: body.kind === SyntaxKind.AsExpression ||
				  body.kind === SyntaxKind.TypeAssertionExpression
				? body.type
				: undefined;

	return !!type && ts.isConstTypeReference(type);
}

function skipUntypedParentheses(
	node: AST.Expression,
	sourceFile: AST.SourceFile,
): AST.Expression {
	while (
		node.kind === SyntaxKind.ParenthesizedExpression &&
		!hasJSDocType(node, sourceFile)
	) {
		node = node.expression;
	}
	return node;
}

export default ruleCreator.createRule(typescriptLanguage, {
	about: {
		description:
			"Reports exported functions and class methods without explicit parameter and return types.",
		id: "moduleBoundaryTypes",
	},
	messages: {
		missingParameterType: {
			primary:
				"This parameter is part of the module's exports but has no explicit type.",
			secondary: [
				"Callers in other modules rely on this type to know which values they can pass.",
				"Without a contextual type, TypeScript treats the parameter as `any`, so mistakes in those calls are not caught.",
			],
			suggestions: [
				"Add a type annotation to the parameter.",
				"In a JavaScript file, add a JSDoc `@param` tag with a type.",
			],
		},
		missingReturnType: {
			primary:
				"This function is part of the module's exports but has no explicit return type.",
			secondary: [
				"Without an explicit return type, changes to the function's body can unintentionally change the type other modules receive.",
				"TypeScript also has to check the function's body to determine its exported type.",
			],
			suggestions: [
				"Add a return type annotation to the function.",
				"In a JavaScript file, add a JSDoc `@returns` tag with a type.",
			],
		},
	},
	setup(context) {
		function checkFile(sourceFile: AST.SourceFile, typeChecker: Checker): void {
			const visited = new Set<ts.Node>();

			for (const statement of sourceFile.statements) {
				checkStatement(statement);
			}

			function checkStatement(statement: AST.Statement): void {
				switch (statement.kind) {
					case SyntaxKind.ClassDeclaration:
					case SyntaxKind.FunctionDeclaration:
					case SyntaxKind.VariableStatement:
						if (
							statement.modifiers?.some(
								(modifier) => modifier.kind === SyntaxKind.ExportKeyword,
							)
						) {
							checkNode(statement);
						}
						break;

					case SyntaxKind.ExportAssignment:
						if (!hasJSDocType(statement, sourceFile)) {
							checkNode(statement.expression);
						}
						break;

					case SyntaxKind.ExportDeclaration:
						if (
							!statement.moduleSpecifier &&
							statement.exportClause?.kind === SyntaxKind.NamedExports
						) {
							for (const specifier of statement.exportClause.elements) {
								checkSymbol(
									typeChecker.getExportSpecifierLocalTargetSymbol(
										specifier as ts.ExportSpecifier,
									),
								);
							}
						}
						break;
				}
			}

			function checkSymbol(symbol: ts.Symbol | undefined): void {
				for (const declaration of symbol?.declarations ?? []) {
					if (declaration.getSourceFile() === sourceFile) {
						checkNode(declaration as AST.AnyNode);
					}
				}
			}

			function checkNode(node: AST.AnyNode): void {
				if (visited.has(node)) {
					return;
				}
				visited.add(node);

				switch (node.kind) {
					case SyntaxKind.ArrayLiteralExpression:
						checkNodes(node.elements);
						break;

					case SyntaxKind.ArrowFunction:
					case SyntaxKind.FunctionDeclaration:
					case SyntaxKind.FunctionExpression:
						checkFunction(node);
						break;

					case SyntaxKind.ClassDeclaration:
					case SyntaxKind.ClassExpression:
						checkNodes(node.members);
						break;

					case SyntaxKind.Constructor:
					case SyntaxKind.GetAccessor:
					case SyntaxKind.MethodDeclaration:
					case SyntaxKind.SetAccessor:
						if (!isPrivateMember(node)) {
							checkFunction(node);
						}
						break;

					case SyntaxKind.Identifier:
						checkSymbol(typeChecker.getSymbolAtLocation(node));
						break;

					case SyntaxKind.ObjectLiteralExpression:
						checkNodes(node.properties);
						break;

					case SyntaxKind.ParenthesizedExpression:
						if (!hasJSDocType(node, sourceFile)) {
							checkNode(node.expression);
						}
						break;

					case SyntaxKind.PropertyAssignment:
						if (!hasJSDocType(node, sourceFile)) {
							checkNode(node.initializer);
						}
						break;

					case SyntaxKind.PropertyDeclaration:
						if (!isPrivateMember(node)) {
							checkTypedInitializer(node);
						}
						break;

					case SyntaxKind.ShorthandPropertyAssignment:
						checkSymbol(typeChecker.getShorthandAssignmentValueSymbol(node));
						break;

					case SyntaxKind.VariableDeclaration:
						checkTypedInitializer(node);
						break;

					case SyntaxKind.VariableStatement:
						checkNodes(node.declarationList.declarations);
						break;
				}
			}

			function checkNodes(nodes: readonly AST.AnyNode[]): void {
				for (const node of nodes) {
					checkNode(node);
				}
			}

			function checkTypedInitializer(
				node: AST.PropertyDeclaration | AST.VariableDeclaration,
			): void {
				if (node.initializer && !node.type && !hasJSDocType(node, sourceFile)) {
					checkNode(node.initializer);
				}
			}

			function checkFunction(node: FunctionNode): void {
				if (
					hasJSDocType(node, sourceFile) ||
					typeChecker.isImplementationOfOverload(
						node as ts.SignatureDeclaration,
					)
				) {
					return;
				}

				for (const parameter of node.parameters) {
					if (
						!parameter.type &&
						!parameter.initializer &&
						!hasJSDocType(parameter, sourceFile)
					) {
						context.report({
							message: "missingParameterType",
							range: getTSNodeRange(parameter.name, sourceFile),
						});
					}
				}

				if (
					node.kind === SyntaxKind.Constructor ||
					node.kind === SyntaxKind.SetAccessor ||
					hasReturnType(node, sourceFile) ||
					returnsConstAssertion(node, sourceFile)
				) {
					return;
				}

				const returnedFunctions = getReturnedFunctions(node, sourceFile);
				if (returnedFunctions) {
					checkNodes(returnedFunctions);
					return;
				}

				context.report({
					message: "missingReturnType",
					range: getTSNodeRange(getFunctionHead(node, sourceFile), sourceFile),
				});
			}
		}

		return {
			visitors: {
				SourceFile: (_, { sourceFile, typeChecker }) => {
					checkFile(sourceFile, typeChecker);
				},
			},
		};
	},
});
