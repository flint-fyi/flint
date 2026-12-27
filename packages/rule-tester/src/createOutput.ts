import {
	applyChangesToText,
	type FileReportWithFix,
	type NormalizedReport,
} from "@flint.fyi/core";

import type { TestCaseNormalized } from "./normalizeTestCase.ts";

export function createOutput(
	reports: NormalizedReport[],
	testCaseNormalized: TestCaseNormalized,
): string | undefined {
	const changeSets = reports
		.filter((report): report is FileReportWithFix => report.fix !== undefined)
		.map((report) => report.fix);

	return changeSets.some((changeSet) => changeSet.length)
		? applyChangesToText(changeSets, testCaseNormalized.code)
		: undefined;
}
