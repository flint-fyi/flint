export const testCasesPath = "cases";

export const defaultTestCases: { files: number[]; rules: string[] } = {
	files: [2, 128, 1024, 4096, 8192],
	rules: ["1", "common", "many"],
};

export interface TestCase {
	files: number;
	rules: TestCaseRules;
}

/**
 * The name of a set in `comparedRules`, or of a single Flint rule.
 */
export type TestCaseRules = 1 | string;
