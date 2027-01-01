import type { RuleOptionSchemas } from "@flint.fyi/rule-data";

import type { PlaygroundRuleOption } from "./types.ts";

type JsonSchema = Record<string, unknown>;

/**
 * Describes a rule's options from their JSON Schemas, so the config view can show a control for each.
 * An option that the other controls can't edit, such as one that takes an object, is edited as JSON.
 */
export function getPlaygroundRuleOptions(
	schemas: RuleOptionSchemas,
): PlaygroundRuleOption[] {
	return Object.entries(schemas)
		.map(([name, jsonSchema]) => ({
			...getOptionControl(jsonSchema),
			...("default" in jsonSchema && { default: jsonSchema.default }),
			...(typeof jsonSchema.description === "string" && {
				description: jsonSchema.description,
			}),
			name,
		}))
		.toSorted((a, b) => a.name.localeCompare(b.name));
}

/**
 * Lists the values an option chooses between, if it only takes booleans and set strings.
 */
function getChoices(jsonSchema: JsonSchema): (boolean | string)[] | undefined {
	const choices = (
		Array.isArray(jsonSchema.anyOf) ? jsonSchema.anyOf : [jsonSchema]
	).flatMap((alternative: JsonSchema): unknown[] => {
		if ("const" in alternative) {
			return [alternative.const];
		}

		if (Array.isArray(alternative.enum)) {
			return alternative.enum;
		}

		return alternative.type === "boolean" ? [true, false] : [undefined];
	});

	return choices.every(
		(choice) => typeof choice === "boolean" || typeof choice === "string",
	)
		? choices
		: undefined;
}

function getOptionControl(
	jsonSchema: JsonSchema,
): Pick<PlaygroundRuleOption, "choices" | "kind"> {
	if (jsonSchema.type === "boolean") {
		return { kind: "boolean" };
	}

	const choices = getChoices(jsonSchema);
	if (choices) {
		return { choices, kind: "choice" };
	}

	if (jsonSchema.type === "integer" || jsonSchema.type === "number") {
		return { kind: "number" };
	}

	return jsonSchema.type === "array" &&
		typeof jsonSchema.items === "object" &&
		jsonSchema.items !== null &&
		"type" in jsonSchema.items &&
		jsonSchema.items.type === "string"
		? { kind: "strings" }
		: { kind: "json" };
}
