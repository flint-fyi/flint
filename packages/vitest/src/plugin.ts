import { configDefaults } from "vitest/config";

import { createPlugin } from "@flint.fyi/core";

import afterAllPaddingLines from "./rules/afterAllPaddingLines.ts";
import afterEachPaddingLines from "./rules/afterEachPaddingLines.ts";
import aliasMethods from "./rules/aliasMethods.ts";
import allPaddingLines from "./rules/allPaddingLines.ts";
import beforeAllPaddingLines from "./rules/beforeAllPaddingLines.ts";
import beforeEachPaddingLines from "./rules/beforeEachPaddingLines.ts";
import conditionalExpects from "./rules/conditionalExpects.ts";
import describePaddingLines from "./rules/describePaddingLines.ts";
import expectGroupPaddingLines from "./rules/expectGroupPaddingLines.ts";
import hookDuplicates from "./rules/hookDuplicates.ts";
import hooksBeforeTestCases from "./rules/hooksBeforeTestCases.ts";
import nodeTestImports from "./rules/nodeTestImports.ts";
import testCasePaddingLines from "./rules/testCasePaddingLines.ts";
import testCasesWithinDescribes from "./rules/testCasesWithinDescribes.ts";
import toHaveLengthMatchers from "./rules/toHaveLengthMatchers.ts";

export const vitest = createPlugin({
	files: {
		all: configDefaults.include,
	},
	name: "Vitest",
	rules: [
		afterAllPaddingLines,
		afterEachPaddingLines,
		aliasMethods,
		allPaddingLines,
		beforeAllPaddingLines,
		beforeEachPaddingLines,
		conditionalExpects,
		describePaddingLines,
		expectGroupPaddingLines,
		hookDuplicates,
		hooksBeforeTestCases,
		nodeTestImports,
		testCasePaddingLines,
		testCasesWithinDescribes,
		toHaveLengthMatchers,
	],
});
