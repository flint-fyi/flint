import {
	applyChangesToText,
	type FileReportWithFix,
	type NormalizedReport,
} from "@flint.fyi/core";

import type { TestCaseNormalized } from "./normalizeTestCase.ts";
import type { InvalidTestCase } from "./types.ts";

export function createOutput(
	reports: NormalizedReport[],
	testCaseNormalized: InvalidTestCase & TestCaseNormalized,
): string | undefined {
	const changeSets = reports
		.filter((report): report is FileReportWithFix => report.fix !== undefined)
		.map((report) => report.fix);

	return changeSets.some((changeSet) => changeSet.length)
		? applyChangesToText(changeSets, testCaseNormalized.code)
		: undefined;
}
