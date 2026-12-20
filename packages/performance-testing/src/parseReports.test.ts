import { describe, expect, it } from "vitest";

import { countReports, parseESLintJson, parseReports } from "./parseReports.ts";

const eslintOutput = `
/repo/src/index.ts
  7:2    error  For-in loops over arrays skips holes  @typescript-eslint/no-for-in-array
  12:13  error  Combine this with the previous 'const' statement  one-var

/repo/src/other.ts
  1:1  error  Combine this with the previous 'const' statement  one-var

\u2716 3 problems (3 errors, 0 warnings)
  2 errors and 0 warnings potentially fixable with the \`--fix\` option.
`;

const flintOutput = `\u001B[90mLinting with flint.config.ts...\u001B[39m
--cache-ignore specified, ignoring the cache...

src/index.ts
  7:2    For-in loops over arrays.  \u001B]8;;https://flint.fyi/rules/ts/forinarrays/\u0007ts/forInArrays\u001B]8;;\u0007
  11:29  Empty block statements.    \u001B]8;;https://flint.fyi/rules/ts/emptyblocks/\u0007ts/emptyBlocks\u001B]8;;\u0007

\u001B[31m\u2716 Found \u001B[1m2 reports\u001B[22m across \u001B[1m1 file\u001B[22m.\u001B[39m

Finished in 1.19s on 128 files with 237 rules.
`;

describe(parseReports, () => {
	it("counts each rule when ESLint reports problems", () => {
		expect(parseReports("eslint", eslintOutput)).toEqual({
			files: undefined,
			ruleCount: undefined,
			rules: { "@typescript-eslint/no-for-in-array": 1, "one-var": 2 },
		});
	});

	it("counts each rule when Flint prints styles and hyperlinks", () => {
		expect(parseReports("flint", flintOutput)).toEqual({
			files: 128,
			ruleCount: 237,
			rules: { "ts/emptyBlocks": 1, "ts/forInArrays": 1 },
		});
	});

	it("counts nothing when neither linter has reports", () => {
		expect(parseReports("eslint", "")?.rules).toEqual({});
		expect(
			parseReports(
				"flint",
				"No linting issues found.\n\nFinished in 12ms on 2 files with 1 rule.\n",
			),
		).toEqual({ files: 2, ruleCount: 1, rules: {} });
	});

	it("keeps the linter's total when a report can't be read", () => {
		const actual = parseReports(
			"eslint",
			eslintOutput.replace("3 problems", "5 problems"),
		);

		expect(actual?.rules["(unrecognized)"]).toBe(2);
		expect(countReports(actual?.rules ?? {})).toBe(5);
	});

	it("returns undefined when ESLint couldn't parse files", () => {
		expect(
			parseReports(
				"eslint",
				`
/repo/src/index.ts
  0:0  error  Parsing error: src/index.ts was not found by the project service

\u2716 1 problem (1 error, 0 warnings)
`,
			),
		).toBeUndefined();
	});

	it.each(["eslint", "flint"] as const)(
		"returns undefined when %s crashes",
		(linter) => {
			expect(
				parseReports(linter, "Error: Cannot find module 'typescript'"),
			).toBeUndefined();
		},
	);

	it("returns undefined when Flint stops before its last line", () => {
		expect(
			parseReports("flint", flintOutput.replace(/Finished.*/, "")),
		).toBeUndefined();
	});
});

describe(parseESLintJson, () => {
	it("counts files and rules when some files have no reports", () => {
		expect(
			parseESLintJson(
				JSON.stringify([
					{ messages: [{ ruleId: "one-var" }, { ruleId: "one-var" }] },
					{ messages: [{ ruleId: null }] },
					{ messages: [] },
				]),
			),
		).toEqual({
			files: 3,
			ruleCount: undefined,
			rules: { "(unrecognized)": 1, "one-var": 2 },
		});
	});

	it.each([
		["crashes", "Error: Cannot find module 'typescript'"],
		[
			"couldn't parse a file",
			JSON.stringify([{ messages: [{ fatal: true, ruleId: null }] }]),
		],
	])("returns undefined when ESLint %s", (_, output) => {
		expect(parseESLintJson(output)).toBeUndefined();
	});
});
