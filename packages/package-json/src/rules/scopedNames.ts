import { z } from "zod/v4";

import { getNodeRange, jsonLanguage } from "@flint.fyi/json-language";

import { getPackagePropertiesOfNames } from "../getPackagePropertiesOfNames.ts";
import { ruleCreator } from "../ruleCreator.ts";

const scopePattern = /^@[^/]+$/;

export default ruleCreator.createRule(jsonLanguage, {
	about: {
		description:
			"Enforces that package names use a specific scope or set of scopes.",
		id: "scopedNames",
	},
	messages: {
		missingPreferredScope: {
			primary:
				"Package name `{{ name }}` does not use the preferred scope `{{ preferred }}`.",
			secondary: [
				"Using a consistent npm scope clarifies package ownership and prevents naming collisions.",
			],
			suggestions: [
				"Add the preferred scope `{{ preferred }}` to the package name.",
			],
		},
		useAllowedScope: {
			primary:
				"Package name scope `{{ scope }}` is not in the list of allowed scopes.",
			secondary: [
				"Restricting package names to approved scopes keeps workspace packages aligned with organization ownership.",
			],
			suggestions: ["Change the package name to use an allowed scope."],
		},
		usePreferredScope: {
			primary:
				"Package name scope `{{ scope }}` does not match the preferred scope `{{ preferred }}`.",
			secondary: [
				"Using a consistent npm scope clarifies package ownership and prevents naming collisions.",
			],
			suggestions: ["Change the package scope to `{{ preferred }}`."],
		},
	},
	options: {
		additionallyAllowed: z
			.array(z.string().regex(scopePattern))
			.default([])
			.describe("Additional permitted scopes, each starting with `@`."),
		preferred: z
			.string()
			.regex(scopePattern)
			.optional()
			.describe("The scope to suggest when a package name needs to change."),
	},
	setup(context) {
		return {
			visitors: {
				Document(node, { options }) {
					if (!options.preferred && !options.additionallyAllowed.length) {
						return;
					}

					const { name: nameProperty } = getPackagePropertiesOfNames(node, [
						"name",
					]);

					if (nameProperty?.value.type !== "String") {
						return;
					}

					const name = nameProperty.value.value;
					const slashIndex = name.indexOf("/");
					const actualScope =
						name.startsWith("@") && slashIndex > 1
							? name.slice(0, slashIndex)
							: undefined;

					if (!name || (name.startsWith("@") && !actualScope)) {
						return;
					}

					if (!options.preferred) {
						if (
							!actualScope ||
							options.additionallyAllowed.includes(actualScope)
						) {
							return;
						}

						context.report({
							data: {
								scope: actualScope,
							},
							message: "useAllowedScope",
							range: getNodeRange(nameProperty.value),
						});
						return;
					}

					if (
						actualScope &&
						(actualScope === options.preferred ||
							options.additionallyAllowed.includes(actualScope))
					) {
						return;
					}

					const range = getNodeRange(nameProperty.value);
					const suggestions = [
						{
							id: "usePreferredScope",
							range,
							text: JSON.stringify(
								`${options.preferred}/${actualScope ? name.slice(slashIndex + 1) : name}`,
							),
						},
					];

					if (actualScope) {
						context.report({
							data: {
								preferred: options.preferred,
								scope: actualScope,
							},
							message: "usePreferredScope",
							range,
							suggestions,
						});
						return;
					}

					context.report({
						data: {
							name,
							preferred: options.preferred,
						},
						message: "missingPreferredScope",
						range,
						suggestions,
					});
				},
			},
		};
	},
});
