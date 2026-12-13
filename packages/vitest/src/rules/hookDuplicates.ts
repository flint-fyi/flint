import {
	getTSNodeRange,
	typescriptLanguage,
} from "@flint.fyi/typescript-language";

import { ruleCreator } from "../ruleCreator.ts";
import { parseVitestFunctionCall } from "../utils/parseVitestFunctionCall.ts";

const checkedHookNames: ReadonlySet<string> = new Set([
	"afterAll",
	"afterEach",
	"beforeAll",
	"beforeEach",
]);

export default ruleCreator.createRule(typescriptLanguage, {
	about: {
		description: "Reports duplicate lifecycle hooks in the same scope.",
		id: "hookDuplicates",
		presets: ["logicalStrict"],
	},
	messages: {
		hookDuplicates: {
			primary: "This hook is already declared in the same scope.",
			secondary: [
				"Vitest runs every hook of the same type in a scope.",
				"Duplicate hooks split one setup or teardown step across several places, and the order they run in depends on the type of hook and the `sequence.hooks` setting.",
			],
			suggestions: ["Merge this hook into the first hook of the same type."],
		},
	},
	setup(context) {
		let hookNamesByScope = [new Set<string>()];

		return {
			visitors: {
				CallExpression(node, { sourceFile }): void {
					const vitestFunction = parseVitestFunctionCall(node);
					if (!vitestFunction) {
						return;
					}

					const { kind, name, targetNode } = vitestFunction;

					if (kind === "describe") {
						hookNamesByScope.push(new Set<string>());
						return;
					}

					if (kind !== "hook" || !checkedHookNames.has(name)) {
						return;
					}

					const hookNames = hookNamesByScope.at(-1);
					if (!hookNames) {
						return;
					}

					if (hookNames.has(name)) {
						context.report({
							message: "hookDuplicates",
							range: getTSNodeRange(targetNode, sourceFile),
						});
						return;
					}

					hookNames.add(name);
				},
				"CallExpression:exit"(node): void {
					if (parseVitestFunctionCall(node)?.kind === "describe") {
						hookNamesByScope.pop();
					}
				},
				"SourceFile:exit"(): void {
					hookNamesByScope = [new Set<string>()];
				},
			},
		};
	},
});
