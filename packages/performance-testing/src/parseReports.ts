import { stripVTControlCharacters } from "node:util";

export type Linter = "eslint" | "flint";

export interface ParsedReports {
	/** How many files were linted, when the linter says. */
	files: number | undefined;

	/** How many reports each rule made, by the linter's name for the rule. */
	rules: Record<string, number>;

	/** How many rules were run, when the linter says. */
	ruleCount: number | undefined;
}

const reportLine = /^ +\d+:\d+ .* (?<rule>\S+)$/gm;

interface Summary {
	finished?: RegExp;
	found: RegExp;
	none: RegExp;
}

const summaries: Record<Linter, Summary> = {
	eslint: {
		found: /^✖ (\d+) problems? \(/m,
		none: /^\s*$/,
	},
	flint: {
		finished: /^Finished in \S+ on (\d+) files? with (\d+) rules?\.$/m,
		found: /^✖ Found (\d+) reports? across /m,
		none: /^No linting issues found\.$/m,
	},
};

export function countReports(rules: Record<string, number>): number {
	return Object.values(rules).reduce((sum, count) => sum + count, 0);
}

/**
 * Reads what a linter reported, or undefined if it didn't finish linting.
 */
export function parseReports(
	linter: Linter,
	output: string,
): ParsedReports | undefined {
	const text = stripVTControlCharacters(output);
	const { finished, found, none } = summaries[linter];
	const total = none.test(text) ? 0 : Number(found.exec(text)?.[1]);
	const finish = finished?.exec(text);

	if (
		Number.isNaN(total) ||
		(finished && !finish) ||
		/^ +\d+:\d+ +error +Parsing error: /m.test(text)
	) {
		return undefined;
	}

	const rules: Record<string, number> = {};
	for (const { groups } of text.matchAll(reportLine)) {
		const rule = groups?.rule ?? "";
		rules[rule] = (rules[rule] ?? 0) + 1;
	}

	const named = countReports(rules);
	if (named !== total) {
		rules["(unrecognized)"] = total - named;
	}

	return {
		files: finish ? Number(finish[1]) : undefined,
		ruleCount: finish ? Number(finish[2]) : undefined,
		rules,
	};
}
