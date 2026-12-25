import {
	getTSNodeRange,
	typescriptLanguage,
} from "@flint.fyi/typescript-language";
import {
	getTrailingCommentRanges,
	NodeFlags,
	SyntaxKind,
} from "@flint.fyi/typescript-language/native/ast";

import { ruleCreator } from "./ruleCreator.ts";

export default ruleCreator.createRule(typescriptLanguage, {
	about: {
		description:
			'Reports unnecessary "use strict" directives in ES modules and classes.',
		id: "unnecessaryUseStricts",
		presets: ["logical", "logicalStrict"],
	},
	messages: {
		unnecessaryUseStrict: {
			primary:
				'This `"use strict"` directive is redundant and can be safely removed.',
			secondary: [
				"ECMAScript modules and class bodies are automatically in strict mode.",
				'The `"use strict"` directive has no effect and is redundant.',
			],
			suggestions: ['Remove the `"use strict"` directive.'],
		},
	},
	setup(context) {
		return {
			visitors: {
				SourceFile(node, { sourceFile }) {
					if (!sourceFile.externalModuleIndicator) {
						return;
					}

					// JSDoc tags such as @import are reparsed into statements that are still comments.
					const firstStatement = node.statements.find(
						(statement) => !(statement.flags & NodeFlags.Reparsed),
					);

					if (
						firstStatement?.kind !== SyntaxKind.ExpressionStatement ||
						firstStatement.expression.kind !== SyntaxKind.StringLiteral ||
						firstStatement.expression.text !== "use strict"
					) {
						return;
					}

					// Comments on the directive's own line go with it, and any later ones stay.
					const directiveEnd =
						getTrailingCommentRanges(
							sourceFile.text,
							firstStatement.getEnd(),
						)?.at(-1)?.end ?? firstStatement.getEnd();
					const fixEnd =
						sourceFile.text.length -
						sourceFile.text.slice(directiveEnd).trimStart().length;

					context.report({
						fix: {
							range: {
								begin: firstStatement.getStart(sourceFile),
								end: fixEnd,
							},
							text: "",
						},
						message: "unnecessaryUseStrict",
						range: getTSNodeRange(firstStatement, sourceFile),
					});
				},
			},
		};
	},
});
