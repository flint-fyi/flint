import { ruleData, type LinterRuleReference } from "@flint.fyi/rule-data";

import type { TestCaseRules } from "../../testCases.ts";

export interface ComparedRule {
	eslint: string;
	flint: string;

	/** The Oxlint rule that checks what the others do, if there is one. */
	oxlint: string | undefined;

	preset: string | undefined;
}

const measuredPresets = new Set(["javascript", "logical", "stylistic"]);

const singleRuleName = "forInArrays";

function compareESLintRules(a: string, b: string) {
	return rankESLintRule(a) - rankESLintRule(b) || a.localeCompare(b);
}

function rankESLintRule(name: string) {
	if (name.startsWith("@typescript-eslint/")) {
		return 0;
	}

	return name.includes("/") ? 2 : 1;
}

// Flint rules are often mapped to several overlapping ESLint rules, such as a
// core rule and its typescript-eslint extension. Enabling all of them would
// make ESLint repeat work that Flint only does once.
function selectESLintRule(references: LinterRuleReference[]) {
	return references
		.map((reference) => reference.name)
		.reduce((selected, name) =>
			compareESLintRules(name, selected) < 0 ? name : selected,
		);
}

// Flint rules whose ESLint and Oxlint rules of the same name aren't comparable.
const incomparableRules = new Set([
	// Flint checks comparisons with an inline index search, and the others check
	// comparisons with a variable that holds its result.
	"arrayExistenceChecksConsistency",
	// Flint and ESLint check some(), while Oxlint only checks indexOf().
	"arrayIncludesMethods",
	// Flint checks forEach() calls, and the others check for loops.
	"arrayLoops",
	// Oxlint only checks JavaScript files, while cases are in TypeScript.
	"getterReturns",
	// Flint allows every directive by default, while the others report them.
	"tsComments",
]);

// Oxlint names its rules after the ESLint rules that they're ported from.
// Other rules that the same Flint rule is mapped to check something else.
function selectOxlintRule(
	eslintRule: string,
	references: LinterRuleReference[] = [],
) {
	const separator = eslintRule.indexOf("/");
	const name = eslintRule.slice(separator + 1);
	const plugin =
		separator === -1
			? "eslint"
			: eslintRule
					.slice(0, separator)
					.replace(/^@typescript-eslint$/, "typescript");
	const named = references
		.map((reference) => reference.name)
		.filter((reference) => reference.endsWith(`/${name}`));

	return named.find((rule) => rule === `${plugin}/${name}`) ?? named[0];
}

const comparableRules: ComparedRule[] = ruleData
	.flatMap((details): ComparedRule[] => {
		const { flint } = details;

		if (
			flint.plugin !== "ts" ||
			flint.status !== "implemented" ||
			!details.eslint?.length
		) {
			return [];
		}

		const eslint = selectESLintRule(details.eslint);

		return [
			{
				eslint,
				flint: flint.name,
				oxlint: incomparableRules.has(flint.name)
					? undefined
					: selectOxlintRule(eslint, details.oxlint),
				preset: flint.preset,
			},
		];
	})
	.toSorted((a, b) => a.flint.localeCompare(b.flint));

const manyRules = comparableRules.filter(
	(rule) => rule.preset !== undefined && measuredPresets.has(rule.preset),
);

const commonRules = manyRules.filter((rule) => rule.preset === "logical");

const singleRule = manyRules.find((rule) => rule.flint === singleRuleName);

if (!singleRule) {
	throw new Error(`No ESLint comparison is known for ts/${singleRuleName}.`);
}

type ComparedRuleSet =
	1 | "common" | "common-oxlint" | "extra" | "many" | "many-oxlint";

const comparedRules: Record<ComparedRuleSet, ComparedRule[]> = {
	1: [singleRule],
	common: commonRules,
	"common-oxlint": selectOxlintRules(commonRules),
	extra: manyRules.filter((rule) => !commonRules.includes(rule)),
	many: manyRules,
	"many-oxlint": selectOxlintRules(manyRules),
};

function selectOxlintRules(rules: readonly ComparedRule[]) {
	return rules.filter(({ oxlint }) => oxlint !== undefined);
}

/**
 * Finds the rules that keep Oxlint from doing the same work as other linters.
 */
export function findRulesWithoutOxlint(rules: TestCaseRules): ComparedRule[] {
	return selectComparedRules(rules).filter(
		({ oxlint }) => oxlint === undefined,
	);
}

/**
 * Finds a named rule set's rules, or else the one rule with that Flint name.
 */
export function selectComparedRules(rules: TestCaseRules): ComparedRule[] {
	if (Object.hasOwn(comparedRules, rules)) {
		return comparedRules[rules as ComparedRuleSet];
	}

	const named = comparableRules.find((rule) => rule.flint === rules);
	if (!named) {
		throw new Error(
			`Unknown rules: ${rules}. Expected ${Object.keys(comparedRules).join(", ")}, or a ts rule with an ESLint equivalent.`,
		);
	}

	return [named];
}
