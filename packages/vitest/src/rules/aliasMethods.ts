import { SyntaxKind } from "typescript";

import {
	getTSNodeRange,
	typescriptLanguage,
	type AST,
} from "@flint.fyi/typescript-language";

import { ruleCreator } from "../ruleCreator.ts";
import { parseVitestFunctionCall } from "../utils/parseVitestFunctionCall.ts";

type MatcherName =
	AST.Identifier | AST.NoSubstitutionTemplateLiteral | AST.StringLiteral;

const canonicalNames = new Map([
	["lastCalledWith", "toHaveBeenLastCalledWith"],
	["lastReturnedWith", "toHaveLastReturnedWith"],
	["nthCalledWith", "toHaveBeenNthCalledWith"],
	["nthReturnedWith", "toHaveNthReturnedWith"],
	["toBeCalled", "toHaveBeenCalled"],
	["toBeCalledTimes", "toHaveBeenCalledTimes"],
	["toBeCalledWith", "toHaveBeenCalledWith"],
	["toReturn", "toHaveReturned"],
	["toReturnTimes", "toHaveReturnedTimes"],
	["toReturnWith", "toHaveReturnedWith"],
	["toThrowError", "toThrow"],
]);

export default ruleCreator.createRule(typescriptLanguage, {
	about: {
		description:
			"Reports alias matchers that have a canonical name, such as `toBeCalled()`.",
		id: "aliasMethods",
		presets: ["stylistic", "stylisticStrict"],
	},
	messages: {
		preferCanonicalName: {
			primary:
				"Prefer the canonical `{{ canonical }}()` matcher over its `{{ alias }}()` alias.",
			secondary: [
				"Vitest provides several matchers under both an alias and a canonical name.",
				"Using one name for each matcher keeps assertions consistent and easier to search for.",
			],
			suggestions: ["Rename the matcher to `{{ canonical }}()`."],
		},
	},
	setup(context) {
		return {
			visitors: {
				CallExpression: (node, { sourceFile }) => {
					const call = parseVitestFunctionCall(node);
					if (call?.kind !== "expect") {
						return;
					}

					const matcher = getMatcherName(node.expression);
					if (!matcher) {
						return;
					}

					const alias = call.members.at(-1);
					const canonical = alias && canonicalNames.get(alias);
					if (!canonical) {
						return;
					}

					const range = getTSNodeRange(matcher, sourceFile);

					context.report({
						data: { alias, canonical },
						fix: {
							range,
							text: getReplacementText(matcher, canonical, sourceFile),
						},
						message: "preferCanonicalName",
						range,
					});
				},
			},
		};
	},
});

function getMatcherName(node: AST.Expression): MatcherName | undefined {
	switch (node.kind) {
		case SyntaxKind.ElementAccessExpression:
			return node.argumentExpression.kind ===
				SyntaxKind.NoSubstitutionTemplateLiteral ||
				node.argumentExpression.kind === SyntaxKind.StringLiteral
				? node.argumentExpression
				: undefined;

		case SyntaxKind.PropertyAccessExpression:
			return node.name.kind === SyntaxKind.Identifier ? node.name : undefined;

		default:
			return undefined;
	}
}

function getReplacementText(
	matcher: MatcherName,
	canonical: string,
	sourceFile: AST.SourceFile,
): string {
	if (matcher.kind === SyntaxKind.Identifier) {
		return canonical;
	}

	const quote = matcher.getText(sourceFile).charAt(0);
	return `${quote}${canonical}${quote}`;
}
