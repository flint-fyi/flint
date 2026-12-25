import type { LinterHost } from "./host.ts";
import type { CharacterReportRange } from "./ranges.ts";
import type { RuleReport } from "./reports.ts";

export type MessageForContext<Context extends RuleContext<never>> =
	Context extends RuleContext<infer MessageId> ? MessageId : never;

export interface RuleContext<MessageId extends string> {
	/**
	 * Gets the spell-checkable ranges of a file being linted,
	 * from the first of its languages that provides them.
	 * @returns The ranges, or `undefined` if none of the file's languages provide them.
	 */
	getSpellCheckRanges: (filePath: string) => CharacterReportRange[] | undefined;
	host: LinterHost;
	report: RuleReporter<MessageId>;
}

export type RuleReporter<MessageId extends string> = (
	report: RuleReport<MessageId>,
) => void;
