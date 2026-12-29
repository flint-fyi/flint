import type { CommentDirectiveType } from "../../types/directives.ts";
import type {
	FileReport,
	NormalizedReportRangeObject,
} from "../../types/reports.ts";

export function createCommentDirectiveAlreadyDisabled(
	range: NormalizedReportRangeObject,
	selection: string,
	previousType: CommentDirectiveType,
): FileReport {
	return {
		about: {
			id: "commentDirectiveAlreadyDisabled",
		},
		message: {
			primary: `The selection "${selection}" is already disabled by a previous flint-${previousType} comment directive.`,
			secondary: [
				"Disabling a rule multiple times in the same scope is redundant.",
				"Redundant directives add noise and can make it harder to tell which directive is active.",
			],
			suggestions: [
				"Remove this redundant directive.",
				"If the earlier directive was unintentional, remove or adjust that directive instead.",
			],
		},
		range,
	};
}
