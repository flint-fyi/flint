import type {
	DocumentNode,
	MemberNode,
	ObjectNode,
	ValueNode,
} from "@humanwhocodes/momoa";

import {
	getNodeRange,
	getNodeText,
	jsonLanguage,
} from "@flint.fyi/json-language";

import { getPackagePropertiesOfNames } from "../getPackagePropertiesOfNames.ts";
import { ruleCreator } from "../ruleCreator.ts";

const packageJsonEntry = `"./package.json": "./package.json"`;

function createSuggestion(node: ValueNode, sourceText: string) {
	const range = getNodeRange(node);

	if (node.type === "Object") {
		const lastMember = node.members.at(-1);
		if (!lastMember) {
			return { range, text: `{ ${packageJsonEntry} }` };
		}

		if (node.members.some(isSubpath)) {
			const { begin, end } = getNodeRange(lastMember);
			const textBefore = sourceText.slice(range.begin, begin);
			const whitespace = textBefore.slice(textBefore.trimEnd().length);

			return {
				range: { begin: end, end },
				text: `,${whitespace}${packageJsonEntry}`,
			};
		}
	}

	return {
		range,
		text: `{ ".": ${getNodeText(node, sourceText)}, ${packageJsonEntry} }`,
	};
}

function getPublishedExports(node: DocumentNode): MemberNode | undefined {
	const { exports, publishConfig } = getPackagePropertiesOfNames(node, [
		"exports",
		"publishConfig",
	]);

	const publishConfigExports =
		publishConfig?.value.type === "Object"
			? publishConfig.value.members.find((member) => isNamed(member, "exports"))
			: undefined;

	return [publishConfigExports, exports].find(
		(property) =>
			property?.value.type === "Object" || property?.value.type === "String",
	);
}

function hasPackageJsonExport(node: ObjectNode): boolean {
	return node.members.some((member) => isNamed(member, "./package.json"));
}

function isNamed({ name }: MemberNode, expected: string): boolean {
	return name.type === "String" && name.value === expected;
}

function isSubpath({ name }: MemberNode): boolean {
	return name.type === "String" && name.value.startsWith(".");
}

export default ruleCreator.createRule(jsonLanguage, {
	about: {
		description:
			"Enforces that `exports` includes an entry for `./package.json`.",
		id: "packageJsonExportPresence",
		presets: ["logical"],
	},
	messages: {
		missingExport: {
			primary: "`exports` is missing an entry for `./package.json`.",
			secondary: [
				"When a package defines `exports`, Node.js prevents importing any subpath that isn't exported.",
				"Tools that load a package's `package.json` by its package name fail if it isn't exported.",
			],
			suggestions: ["Add a `./package.json` entry to `exports`."],
		},
	},
	setup(context) {
		return {
			visitors: {
				Document(node, { sourceText }) {
					const property = getPublishedExports(node);
					if (
						!property ||
						(property.value.type === "Object" &&
							hasPackageJsonExport(property.value))
					) {
						return;
					}

					context.report({
						message: "missingExport",
						range: getNodeRange(property.name),
						suggestions: [
							{
								id: "addPackageJsonExport",
								...createSuggestion(property.value, sourceText),
							},
						],
					});
				},
			},
		};
	},
});
