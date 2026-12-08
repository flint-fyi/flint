import {
	typescriptLanguage,
	type AST,
	type TypeScriptFileServices,
} from "@flint.fyi/typescript-language";
import { SyntaxKind } from "@flint.fyi/typescript-language/native/ast";

import { ruleCreator } from "./ruleCreator.ts";
import { getRegExpLiteralDetails } from "./utils/getRegExpLiteralDetails.ts";

interface ControlCharInfo {
	codePoint: number;
	end: number;
	found: string;
	start: number;
	suggestedEscape?: string | undefined;
}

const knownControlEscapes: Record<number, string> = {
	0: String.raw`\0`,
	9: String.raw`\t`,
	10: String.raw`\n`,
	11: String.raw`\v`,
	12: String.raw`\f`,
	13: String.raw`\r`,
};

const controlCharacterSinglePattern =
	/\\x(0[0-9a-fA-F]|1[0-9a-fA-F])|\\u00(0[0-9a-fA-F]|1[0-9a-fA-F])|\\u\{([0-9a-fA-F]|1[0-9a-fA-F])\}|\\c[A-Z]/g;
const controlCharacterDoubleEscapedPattern =
	/\\\\x(0[0-9A-Fa-f]|1[0-9A-Fa-f])|\\\\u00(0[0-9A-Fa-f]|1[0-9A-Fa-f])|\\\\u\{([0-9A-Fa-f]|1[0-9A-Fa-f])\}|\\\\c[A-Z]/g;

function findControlCharacters(pattern: string, doubleEscaped: boolean) {
	const issues: ControlCharInfo[] = [];

	const searchPattern = doubleEscaped
		? controlCharacterDoubleEscapedPattern
		: controlCharacterSinglePattern;

	let match: null | RegExpExecArray;
	while ((match = searchPattern.exec(pattern)) !== null) {
		const found = match[0];
		const normalizedMatch = doubleEscaped ? found.slice(1) : found;
		const codePoint = parseControlCharCodePoint(normalizedMatch);

		if (codePoint !== undefined && codePoint <= 0x1f) {
			const suggestedEscape = knownControlEscapes[codePoint];
			issues.push({
				codePoint,
				end: match.index + found.length,
				found,
				start: match.index,
				suggestedEscape: suggestedEscape
					? doubleEscaped
						? "\\" + suggestedEscape
						: suggestedEscape
					: undefined,
			});
		}
	}

	return issues;
}

function formatCodePoint(codePoint: number): string {
	return `U+${codePoint.toString(16).toUpperCase().padStart(4, "0")}`;
}

function parseControlCharCodePoint(match: string): number | undefined {
	if (match.startsWith(String.raw`\x`)) {
		return Number.parseInt(match.slice(2), 16);
	}

	if (match.startsWith(String.raw`\u{`)) {
		return Number.parseInt(match.slice(3, -1), 16);
	}

	if (match.startsWith(String.raw`\u00`)) {
		return Number.parseInt(match.slice(4), 16);
	}

	if (match.startsWith(String.raw`\c`)) {
		const letter = match[2];
		if (letter) {
			// flint-disable-next-line ts/stringCodePoints
			// eslint-disable-next-line unicorn/prefer-code-point -- arithmetic relies on charCodeAt returning a number, not undefined
			return letter.charCodeAt(0) - 64;
		}
	}

	return undefined;
}

export default ruleCreator.createRule(typescriptLanguage, {
	about: {
		description: "Reports control characters in regular expressions.",
		id: "regexControlCharacters",
		presets: ["logical", "logicalStrict"],
	},
	messages: {
		unexpectedControlChar: {
			primary:
				"Unexpected control character '{{ found }}' ({{ codePoint }}) in regular expression.",
			secondary: [
				"Control characters in regular expressions are rarely intentional and can cause unexpected matching behavior.",
				"If intentional, consider using a more readable escape sequence.",
			],
			suggestions: ["Remove the control character or use a standard escape."],
		},
	},
	setup(context) {
		function reportIssues(issues: ControlCharInfo[], start: number) {
			for (const issue of issues) {
				context.report({
					data: {
						codePoint: formatCodePoint(issue.codePoint),
						found: issue.found,
					},
					message: "unexpectedControlChar",
					range: {
						begin: start + 1 + issue.start,
						end: start + 1 + issue.end,
					},
				});
			}
		}

		function checkRegexLiteral(
			node: AST.RegularExpressionLiteral,
			services: TypeScriptFileServices,
		) {
			const { pattern, start } = getRegExpLiteralDetails(node, services);
			const issues = findControlCharacters(pattern, false);

			reportIssues(issues, start - 1);
		}

		function checkRegExpConstructor(
			node: AST.CallExpression | AST.NewExpression,
			services: TypeScriptFileServices,
		) {
			if (
				node.expression.kind !== SyntaxKind.Identifier ||
				node.expression.text !== "RegExp"
			) {
				return;
			}

			const args = node.arguments;
			if (!args?.length) {
				return;
			}

			// eslint-disable-next-line @typescript-eslint/no-non-null-assertion
			const stringLiteral = args[0]!;

			if (stringLiteral.kind !== SyntaxKind.StringLiteral) {
				return;
			}

			const rawText = stringLiteral.getText(services.sourceFile);
			const pattern = rawText.slice(1, -1);
			const issues = findControlCharacters(pattern, true);

			reportIssues(issues, stringLiteral.getStart(services.sourceFile));
		}

		return {
			visitors: {
				CallExpression: checkRegExpConstructor,
				NewExpression: checkRegExpConstructor,
				RegularExpressionLiteral: checkRegexLiteral,
			},
		};
	},
});
