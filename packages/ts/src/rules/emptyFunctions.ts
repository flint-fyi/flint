import {
	getTSNodeRange,
	typescriptLanguage,
	type AST,
} from "@flint.fyi/typescript-language";
import {
	isParameterPropertyDeclaration,
	SyntaxKind,
} from "@flint.fyi/typescript-language/native/ast";

import { ruleCreator } from "./ruleCreator.ts";

function hasComments(block: AST.Block, sourceFile: AST.SourceFile) {
	const fullText = sourceFile.getFullText();
	const openBrace = block.getStart(sourceFile);
	const closeBrace = block.getEnd();
	// flint-disable-next-line ts/stringSliceMethods
	// eslint-disable-next-line unicorn/prefer-string-slice -- relies on substring argument-swapping for statement-less blocks
	const innerText = fullText.substring(openBrace + 1, closeBrace - 1);

	return /\S+/.test(innerText.trim());
}

function isEmptyBlock(block: AST.Block, sourceFile: AST.SourceFile) {
	return !block.statements.length && !hasComments(block, sourceFile);
}

export default ruleCreator.createRule(typescriptLanguage, {
	about: {
		description:
			"Reports empty functions that should contain code or a comment.",
		id: "emptyFunctions",
		presets: ["stylistic", "stylisticStrict"],
	},
	messages: {
		emptyFunction: {
			primary:
				"Empty functions should contain code or a comment explaining why they are empty.",
			secondary: [
				"Empty functions can reduce readability because readers need to guess whether it's intentional or not.",
				"Adding a comment makes the intention clear.",
			],
			suggestions: [
				"Add a comment explaining why the function is intentionally empty.",
				"Add to the function body.",
			],
		},
	},
	setup(context) {
		function checkFunctionBody(
			node: AST.AnyNode,
			body: AST.Block | undefined,
			sourceFile: AST.SourceFile,
		) {
			if (body && isEmptyBlock(body, sourceFile)) {
				context.report({
					message: "emptyFunction",
					range: getTSNodeRange(node, sourceFile),
				});
			}
		}

		return {
			visitors: {
				ArrowFunction: (node, { sourceFile }) => {
					if (node.body.kind === SyntaxKind.Block) {
						checkFunctionBody(node, node.body, sourceFile);
					}
				},
				Constructor: (node, { sourceFile }) => {
					if (
						node.parameters.some((parameter) =>
							isParameterPropertyDeclaration(parameter, node),
						)
					) {
						return;
					}

					checkFunctionBody(node, node.body, sourceFile);
				},
				FunctionDeclaration: (node, { sourceFile }) => {
					checkFunctionBody(node, node.body, sourceFile);
				},
				FunctionExpression: (node, { sourceFile }) => {
					checkFunctionBody(node, node.body, sourceFile);
				},
				GetAccessor: (node, { sourceFile }) => {
					checkFunctionBody(node, node.body, sourceFile);
				},
				MethodDeclaration: (node, { sourceFile }) => {
					checkFunctionBody(node, node.body, sourceFile);
				},
				SetAccessor: (node, { sourceFile }) => {
					checkFunctionBody(node, node.body, sourceFile);
				},
			},
		};
	},
});
