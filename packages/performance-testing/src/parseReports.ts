import { stripVTControlCharacters } from "node:util";

import z from "zod/v4";

import { jsonCodec } from "@flint.fyi/core";

export type Linter = "eslint" | "flint" | "oxlint";

export interface ParsedReports {
	/** How many files were linted, when the linter says. */
	files: number | undefined;

	/** How many reports each rule made, by the linter's name for the rule. */
	rules: Record<string, number>;

	/** How many rules were run, when the linter says. */
	ruleCount: number | undefined;
}

const eslintResults = jsonCodec(
	z.array(
		z.object({
			messages: z.array(
				z.object({
					fatal: z.boolean().optional(),
					ruleId: z.string().nullable(),
				}),
			),
		}),
	),
);

const reportLine = /^ +\d+:\d+ .* (?<rule>\S+)$/gm;

interface Summary {
	/** Matches when something went wrong other than rules having reports. */
	failed?: RegExp;

	finished?: RegExp;
	found: RegExp;

	/** Matches when there are no reports, if found doesn't match then. */
	none?: RegExp;

	report: RegExp;
}

/** Stands in for the rule of reports that didn't come with a readable one. */
const unrecognized = "(unrecognized)";

const summaries: Record<Linter, Summary> = {
	eslint: {
		failed: /^ +\d+:\d+ +error +Parsing error: /m,
		found: /^✖ (\d+) problems? \(/m,
		none: /^\s*$/,
		report: reportLine,
	},
	flint: {
		finished: /^Finished in \S+ on (\d+) files? with (\d+) rules?\.$/m,
		found: /^✖ Found (\d+) reports? across /m,
		none: /^No linting issues found\.$/m,
		report: reportLine,
	},
	oxlint: {
		// Syntax errors don't have a code in front of them, as rules' reports do.
		failed:
			/^ {2}[x×] (?:typescript\(tsconfig-error\)|(?![\w-]+\([\w/-]+\): ))/m,
		finished:
			/^Finished in \S+ on (\d+) files? with (\d+) rules? using \d+ threads?\.$/m,
		found: /^Found 0 warnings and (\d+) errors?\.$/m,
		report: /^ {2}[x×] (?<plugin>[\w-]+)\((?<rule>[\w/-]+)\): /gm,
	},
};

export function countReports(rules: Record<string, number>): number {
	return Object.values(rules).reduce((sum, count) => sum + count, 0);
}

/**
 * Reads ESLint's JSON format, which says how many files were linted.
 */
export function parseESLintJson(output: string): ParsedReports | undefined {
	const { data: results } = eslintResults.safeDecode(output);
	const messages = results?.flatMap((result) => result.messages);

	if (!results || !messages || messages.some(({ fatal }) => fatal)) {
		return undefined;
	}

	return {
		files: results.length,
		ruleCount: undefined,
		rules: countBy(messages.map(({ ruleId }) => ruleId ?? unrecognized)),
	};
}

/**
 * Reads what a linter reported, or undefined if it didn't finish linting.
 */
export function parseReports(
	linter: Linter,
	output: string,
): ParsedReports | undefined {
	const text = stripVTControlCharacters(output);
	const { failed, finished, found, none, report } = summaries[linter];
	const total = none?.test(text) ? 0 : Number(found.exec(text)?.[1]);
	const finish = finished?.exec(text);

	if (Number.isNaN(total) || (finished && !finish) || failed?.test(text)) {
		return undefined;
	}

	const rules = countBy(
		Array.from(text.matchAll(report), ({ groups }) =>
			[groups?.plugin, groups?.rule].filter(Boolean).join("/"),
		),
	);
	const named = countReports(rules);
	if (named !== total) {
		rules[unrecognized] = total - named;
	}

	return {
		files: finish ? Number(finish[1]) : undefined,
		ruleCount: finish ? Number(finish[2]) : undefined,
		rules,
	};
}

function countBy(names: readonly string[]): Record<string, number> {
	const counts: Record<string, number> = {};
	for (const name of names) {
		counts[name] = (counts[name] ?? 0) + 1;
	}
	return counts;
}
