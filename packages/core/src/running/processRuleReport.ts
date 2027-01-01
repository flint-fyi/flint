import { nullThrows } from "@flint.fyi/utils";

import type { LanguageFileBase } from "../types/languages.ts";
import type { FileReport, RuleReport } from "../types/reports.ts";
import type { AnyRule } from "../types/rules.ts";
import {
	getColumnAndLineOfPosition,
	type SourceFileWithLineMap,
} from "../utils/getColumnAndLineOfPosition.ts";

const sourcesByFile = new WeakMap<LanguageFileBase, SourceFileWithLineMap>();

/**
 * Joins rule report data with data from the file being linted and parent rule.
 */
export function processRuleReport(
	currentFile: LanguageFileBase,
	rule: AnyRule,
	ruleReport: RuleReport,
): FileReport | null {
	let range = ruleReport.range;
	let fix =
		ruleReport.fix && !Array.isArray(ruleReport.fix)
			? [ruleReport.fix]
			: ruleReport.fix;
	let suggestions = ruleReport.suggestions;
	const { adjustReportRange } = currentFile;
	if (adjustReportRange != null) {
		const adjustedRange = adjustReportRange(ruleReport.range, "report");
		if (adjustedRange == null) {
			return null;
		}
		range = adjustedRange;
		fix &&= fix
			.map((fix) => {
				const range = adjustReportRange(fix.range, "change");
				return (
					range && {
						...fix,
						range,
					}
				);
			})
			.filter((f) => f != null);

		suggestions &&= suggestions
			.map((s) => {
				if ("files" in s) {
					// TODO: support cross-file suggestions
					return null;
				}
				const range = adjustReportRange(s.range, "change");
				return (
					range && {
						...s,
						range,
					}
				);
			})
			.filter((s) => s != null);
	}

	let source = sourcesByFile.get(currentFile);
	if (source?.text !== currentFile.about.sourceText) {
		source = { text: currentFile.about.sourceText };
		sourcesByFile.set(currentFile, source);
	}

	return {
		...ruleReport,
		about: {
			...rule.about,
			id: rule.about.pluginId
				? `${rule.about.pluginId}/${rule.about.id}`
				: rule.about.id,
		},
		fix,
		message: nullThrows(
			rule.messages[ruleReport.message],
			`Rule "${rule.about.id}" reported message "${ruleReport.message}" which is not defined in its messages.`,
		),
		range: {
			begin: getColumnAndLineOfPosition(source, range.begin),
			end: getColumnAndLineOfPosition(source, range.end),
		},
		suggestions,
	};
}
