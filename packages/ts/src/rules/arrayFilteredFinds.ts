import { SyntaxKind } from "typescript";

import type { Fix } from "@flint.fyi/core";
import {
	getStaticNumberValue,
	getTSNodeRange,
	typescriptLanguage,
	type AST,
	type Checker,
} from "@flint.fyi/typescript-language";

import { ruleCreator } from "./ruleCreator.ts";
import { countCommentsInRange } from "./utils/countCommentsInRange.ts";
import { isArrayOrTupleTypeAtLocation } from "./utils/isArrayOrTupleTypeAtLocation.ts";

function createFindFix(
	node: AST.Expression,
	filterCall: AST.CallExpression & { expression: AST.PropertyAccessExpression },
	sourceFile: AST.SourceFile,
): Fix[] | undefined {
	const accessorRange = { begin: filterCall.getEnd(), end: node.getEnd() };

	if (countCommentsInRange(sourceFile.text, accessorRange)) {
		return undefined;
	}

	return [
		{
			range: getTSNodeRange(filterCall.expression.name, sourceFile),
			text: "find",
		},
		{
			range: accessorRange,
			text: "",
		},
	];
}

function hasFindLast(
	filterCall: AST.CallExpression,
	typeChecker: Checker,
): boolean {
	return !!typeChecker
		.getNonNullableType(typeChecker.getTypeAtLocation(filterCall))
		.getProperty("findLast");
}

function isArrayFilterCall(
	node: AST.Expression,
	typeChecker: Checker,
): node is AST.CallExpression & { expression: AST.PropertyAccessExpression } {
	return (
		node.kind === SyntaxKind.CallExpression &&
		node.expression.kind === SyntaxKind.PropertyAccessExpression &&
		node.expression.name.text === "filter" &&
		!!node.arguments.length &&
		node.arguments.length <= 2 &&
		isArrayOrTupleTypeAtLocation(node.expression.expression, typeChecker)
	);
}

export default ruleCreator.createRule(typescriptLanguage, {
	about: {
		description:
			"Reports using `.filter()` when only the first or last matching element is needed.",
		id: "arrayFilteredFinds",
		presets: ["stylistic", "stylisticStrict"],
	},
	messages: {
		preferFind: {
			primary: "Prefer `.find()` over `.filter()[0]`.",
			secondary: [
				"Using `.filter()` to get only the first matching element creates an unnecessary intermediate array.",
				"The `.find()` method is more efficient as it stops iteration once a match is found.",
			],
			suggestions: ["Replace `.filter(callback)[0]` with `.find(callback)`."],
		},
		preferFindLast: {
			primary:
				"Prefer `.findLast()` over `.filter().pop()` or `.filter().at(-1)`.",
			secondary: [
				"Using `.filter()` to get only the last matching element creates an unnecessary intermediate array.",
				"The `.findLast()` method is more efficient as it iterates from the end and stops once a match is found.",
			],
			suggestions: [
				"Replace `.filter(callback).pop()` or `.filter(callback).at(-1)` with `.findLast(callback)`.",
			],
		},
	},
	setup(context) {
		return {
			visitors: {
				CallExpression: (node, { sourceFile, typeChecker }) => {
					if (node.expression.kind !== SyntaxKind.PropertyAccessExpression) {
						return;
					}

					const methodName = node.expression.name.text;
					const objectExpression = node.expression.expression;

					switch (methodName) {
						case "pop":
							if (
								!node.arguments.length &&
								isArrayFilterCall(objectExpression, typeChecker) &&
								hasFindLast(objectExpression, typeChecker)
							) {
								context.report({
									message: "preferFindLast",
									range: getTSNodeRange(node, sourceFile),
								});
							}
							return;

						case "shift":
							if (
								!node.arguments.length &&
								isArrayFilterCall(objectExpression, typeChecker)
							) {
								context.report({
									fix: createFindFix(node, objectExpression, sourceFile),
									message: "preferFind",
									range: getTSNodeRange(node, sourceFile),
								});
							}
							return;

						case "at":
							if (node.arguments.length === 1) {
								// eslint-disable-next-line @typescript-eslint/no-non-null-assertion
								const arg = node.arguments[0]!;

								if (
									getStaticNumberValue(arg) === 0 &&
									isArrayFilterCall(objectExpression, typeChecker)
								) {
									context.report({
										fix: createFindFix(node, objectExpression, sourceFile),
										message: "preferFind",
										range: getTSNodeRange(node, sourceFile),
									});
									return;
								}

								if (
									getStaticNumberValue(arg) === -1 &&
									isArrayFilterCall(objectExpression, typeChecker) &&
									hasFindLast(objectExpression, typeChecker)
								) {
									context.report({
										message: "preferFindLast",
										range: getTSNodeRange(node, sourceFile),
									});
								}
							}
					}
				},
				ElementAccessExpression: (node, { sourceFile, typeChecker }) => {
					if (
						getStaticNumberValue(node.argumentExpression) === 0 &&
						isArrayFilterCall(node.expression, typeChecker)
					) {
						context.report({
							fix: createFindFix(node, node.expression, sourceFile),
							message: "preferFind",
							range: getTSNodeRange(node, sourceFile),
						});
					}
				},
			},
		};
	},
});
