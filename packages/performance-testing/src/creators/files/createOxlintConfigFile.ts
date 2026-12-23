import type { TestCaseRules } from "../../testCases.ts";
import { createRuleEntry } from "./createRuleEntry.ts";
import { findRulesWithoutOxlint, selectComparedRules } from "./rules.ts";

/**
 * Creates Oxlint's config, or undefined if it doesn't have each of the rules.
 */
export function createOxlintConfigFile(
	rules: TestCaseRules,
): object | undefined {
	if (findRulesWithoutOxlint(rules).length) {
		return undefined;
	}

	const enabled = selectComparedRules(rules).flatMap(({ eslint, oxlint }) =>
		oxlint === undefined ? [] : [{ eslint, oxlint }],
	);

	return {
		categories: { correctness: "off" },
		ignorePatterns: ["node_modules", "*.config.*"],
		options: { typeAware: true },
		plugins: [
			...new Set(
				enabled.map(({ oxlint }) => oxlint.slice(0, oxlint.indexOf("/"))),
			),
		].toSorted((left, right) => left.localeCompare(right)),
		rules: Object.fromEntries(
			enabled.map(({ eslint, oxlint }) => [oxlint, createRuleEntry(eslint)]),
		),
	};
}
