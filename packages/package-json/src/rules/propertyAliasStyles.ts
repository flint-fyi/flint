import { z } from "zod/v4";

import { getNodeRange, jsonLanguage } from "@flint.fyi/json-language";

import { removeObjectProperty } from "../removeObjectProperty.ts";
import { ruleCreator } from "../ruleCreator.ts";

const aliasPairs = [
	["bundleDependencies", "bundledDependencies"],
	["license", "licence"],
] as const;

export default ruleCreator.createRule(jsonLanguage, {
	about: {
		description:
			"Enforces consistent spellings for package.json properties that have aliases.",
		id: "propertyAliasStyles",
		presets: ["stylistic"],
	},
	messages: {
		preferSpelling: {
			primary: "Prefer the `{{ preferred }}` spelling over `{{ actual }}`.",
			secondary: [
				"npm recognizes both spellings of this property, but tools that read `package.json` directly might only look for one.",
				"Using one spelling consistently makes the property predictable to find across packages.",
			],
			suggestions: ["Rename the property to `{{ preferred }}`."],
		},
		redundantAlias: {
			primary:
				"`{{ actual }}` is an alias of `{{ preferred }}`, which is also declared.",
			secondary: [
				"Both spellings describe the same package metadata, so npm only uses one of them.",
				"If their values differ, tools might disagree on which one applies.",
			],
			suggestions: ["Remove the `{{ actual }}` property."],
		},
	},
	options: {
		prefer: z
			.strictObject({
				bundleDependencies: z
					.enum(["bundleDependencies", "bundledDependencies"])
					.default("bundleDependencies")
					.describe("Which spelling of `bundleDependencies` to enforce."),
				license: z
					.enum(["license", "licence"])
					.default("license")
					.describe("Which spelling of `license` to enforce."),
			})
			.prefault({})
			.describe("Which spelling to enforce for each aliased property."),
	},
	setup(context) {
		return {
			visitors: {
				Document(node, { options }) {
					const root = node.body;
					if (root.type !== "Object") {
						return;
					}

					const propertiesByName = Map.groupBy(
						root.members,
						(property) =>
							property.name.type === "String" && property.name.value,
					);

					for (const [canonical, alternative] of aliasPairs) {
						const preferred = options.prefer[canonical];
						const actual = preferred === canonical ? alternative : canonical;

						for (const property of propertiesByName.get(actual) ?? []) {
							const range = getNodeRange(property.name);

							if (!propertiesByName.has(preferred)) {
								context.report({
									data: { actual, preferred },
									fix: { range, text: JSON.stringify(preferred) },
									message: "preferSpelling",
									range,
								});
								continue;
							}

							context.report({
								data: { actual, preferred },
								message: "redundantAlias",
								range,
								suggestions: [
									{
										id: "removeAlias",
										...removeObjectProperty(property, root),
									},
								],
							});
						}
					}
				},
			},
		};
	},
});
