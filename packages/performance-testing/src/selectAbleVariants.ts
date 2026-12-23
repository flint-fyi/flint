import {
	findRulesWithoutOxlint,
	selectComparedRules,
} from "./creators/files/rules.ts";
import type { TestCaseRules } from "./testCases.ts";
import type { Variant } from "./variants.ts";

/**
 * Says which variants are left out of cases with some of the rule sets.
 */
export function describeLeftOutVariants(
	variants: readonly Variant[],
	ruleSets: readonly TestCaseRules[],
): string[] {
	return variants.flatMap((variant) =>
		ruleSets.flatMap((ruleSet) =>
			isAble(variant, ruleSet)
				? []
				: `${variant.name} isn't measured with ${ruleSet}, because it has no equivalent for ${findRulesWithoutOxlint(ruleSet).length} of its ${selectComparedRules(ruleSet).length} rules.`,
		),
	);
}

/**
 * Keeps the variants that have every rule in a set.
 * @throws If there are none.
 */
export function selectAbleVariants(
	variants: readonly Variant[],
	ruleSet: TestCaseRules,
): Variant[] {
	const able = variants.filter((variant) => isAble(variant, ruleSet));

	if (!able.length) {
		throw new Error(
			[
				`No selected variant can be measured with ${ruleSet}.`,
				...describeLeftOutVariants(variants, [ruleSet]),
				"Try common-oxlint or many-oxlint.",
			].join(" "),
		);
	}

	return able;
}

function isAble({ linter }: Variant, ruleSet: TestCaseRules): boolean {
	return linter !== "oxlint" || !findRulesWithoutOxlint(ruleSet).length;
}
