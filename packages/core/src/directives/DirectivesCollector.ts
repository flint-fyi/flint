import type {
	CommentDirective,
	CommentDirectiveType,
	CommentDirectiveWithinFile,
} from "../types/directives.ts";
import type {
	FileReport,
	NormalizedReportRangeObject,
} from "../types/reports.ts";
import { getDisableNextLineRange } from "./getDisableNextLineRange.ts";
import { isCommentDirectiveType } from "./predicates.ts";
import { directiveReports } from "./reports/directiveReports.ts";

export interface DirectiveCollection {
	directives: CommentDirective[];
	fileDirective?: CommentDirective;
	reports: FileReport[];
}

export class DirectivesCollector {
	#directives: CommentDirective[] = [];
	#fileDirective: CommentDirective | undefined;
	#reports: FileReport[] = [];
	#selectionsForFile = new Set<string>();
	#selectionsForRanges = new Set<string>();

	#statementsStartIndex: number;

	constructor(firstStatementIndex: number) {
		this.#statementsStartIndex = firstStatementIndex;
	}

	add(
		range: NormalizedReportRangeObject,
		selection: string,
		type: string,
	): void {
		if (!isCommentDirectiveType(type)) {
			this.#reports.push(directiveReports.createUnknown(type, range));
			return;
		}

		if (!selection.trim()) {
			this.#reports.push(directiveReports.createNoSelection(type, range));
			return;
		}

		const selections = [
			// <flint-directive> a a b => ["a", "b"]
			...new Set(
				selection
					.trim()
					.split(/\s+/)
					.map((text) => text.trim()),
			),
		];
		const directive: CommentDirective = {
			range,
			selections,
			type,
		};

		this.#directives.push(directive);

		switch (type) {
			case "disable-file":
				this.#validateDisableFileDirective(directive);
				break;
			case "disable-lines-begin":
				this.#validateDisableLinesBeginDirective(directive);
				break;
			case "disable-lines-end":
				this.#validateDisableLinesEndDirective(directive);
				break;
		}
	}

	collect(): DirectiveCollection {
		const deferredReports = this.#collectDeferredNextLineReports();
		return {
			directives: this.#directives,
			...(this.#fileDirective && { fileDirective: this.#fileDirective }),
			reports: [...this.#reports, ...deferredReports],
		};
	}

	// TODO: These selection validators only check for this.#selections.has.
	// However, that doesn't match on asterisks/wildcard selectors.
	// Eventually they should more accurately check for wildcard overlaps.
	// https://github.com/flint-fyi/flint/issues/245

	#collectDeferredNextLineReports() {
		const reports: FileReport[] = [];

		const nextLineDirectives = this.#directives.filter(
			(d): d is CommentDirectiveWithinFile => d.type === "disable-next-line",
		);

		if (!nextLineDirectives.length) {
			return reports;
		}

		const beginEndDirectives = this.#directives.filter(
			(d): d is CommentDirectiveWithinFile =>
				d.type === "disable-lines-begin" || d.type === "disable-lines-end",
		);

		for (const directive of nextLineDirectives) {
			const effectiveTarget = getDisableNextLineRange(directive).end;
			const activeAtTarget = new Set<string>();

			for (const bed of beginEndDirectives) {
				if (bed.range.begin.line >= effectiveTarget) {
					continue;
				}

				if (bed.type === "disable-lines-begin") {
					for (const sel of bed.selections) {
						activeAtTarget.add(sel);
					}
				} else {
					for (const sel of bed.selections) {
						activeAtTarget.delete(sel);
					}
				}
			}

			for (const selection of directive.selections) {
				const previousType = this.#getPreviousDisableType(
					selection,
					activeAtTarget,
				);
				if (previousType) {
					reports.push(
						directiveReports.createAlreadyDisabled(
							directive.range,
							selection,
							previousType,
						),
					);
				}
			}
		}

		return reports;
	}

	#getPreviousDisableType(
		selection: string,
		selectionsForRanges: Set<string>,
	): CommentDirectiveType | undefined {
		if (this.#selectionsForFile.has(selection)) {
			return "disable-file";
		}

		return selectionsForRanges.has(selection)
			? "disable-lines-begin"
			: undefined;
	}

	#validateDisableFileDirective(directive: CommentDirective) {
		if (directive.range.begin.raw > this.#statementsStartIndex) {
			this.#reports.push(
				directiveReports.createFileAfterContent(directive.range),
			);
			return;
		}

		this.#fileDirective ??= directive;

		for (const selection of directive.selections) {
			if (this.#selectionsForFile.has(selection)) {
				this.#reports.push(
					directiveReports.createAlreadyDisabled(
						directive.range,
						selection,
						"disable-file",
					),
				);
			} else {
				this.#selectionsForFile.add(selection);
			}
		}
	}

	#validateDisableLinesBeginDirective(directive: CommentDirective) {
		for (const selection of directive.selections) {
			const previousType = this.#getPreviousDisableType(
				selection,
				this.#selectionsForRanges,
			);
			if (previousType) {
				this.#reports.push(
					directiveReports.createAlreadyDisabled(
						directive.range,
						selection,
						previousType,
					),
				);
			} else {
				this.#selectionsForRanges.add(selection);
			}
		}
	}

	#validateDisableLinesEndDirective(directive: CommentDirective) {
		for (const selection of directive.selections) {
			if (this.#selectionsForRanges.has(selection)) {
				this.#selectionsForRanges.delete(selection);
			} else {
				this.#reports.push(
					directiveReports.createNotPreviouslyDisabled(
						directive.range,
						selection,
					),
				);
			}
		}
	}
}
