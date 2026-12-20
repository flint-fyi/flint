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
		allowed: z
			.array(z.string().regex(scopePattern))
			.default([])
			.describe("Additional permitted scopes, each starting with `@`."),
		preferred: z
			.string()
			.regex(scopePattern)
			.optional()
			.describe("The scope to suggest or fix for private packages."),
	},
	setup(context) {
		return {
			visitors: {
				Document(node, { options }) {
					if (!options.preferred && !options.allowed.length) {
						return;
					}

					const { name: nameProperty, private: privateProperty } =
						getPackagePropertiesOfNames(node, ["name", "private"]);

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
						if (!actualScope || options.allowed.includes(actualScope)) {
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
							options.allowed.includes(actualScope))
					) {
						return;
					}

					const isPrivate =
						privateProperty?.value.type === "Boolean" &&
						privateProperty.value.value;
					const range = getNodeRange(nameProperty.value);
					const change = {
						range,
						text: JSON.stringify(
							`${options.preferred}/${actualScope ? name.slice(slashIndex + 1) : name}`,
						),
					};
					const fix = isPrivate ? change : undefined;
					const suggestions = isPrivate
						? undefined
						: [{ id: "usePreferredScope", ...change }];

					if (actualScope) {
						context.report({
							data: {
								preferred: options.preferred,
								scope: actualScope,
							},
							fix,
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
						fix,
						message: "missingPreferredScope",
						range,
						suggestions,
					});
				},
			},
		};
	},
});
