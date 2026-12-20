import type { Measurement } from "./measureVariant.ts";

export interface MeasuredCase {
	/** Identifies the case's row, under the headings of its table. */
	labels: string[];

	/** The rules in this case, to match up names across linters. */
	rules: string | undefined;

	/** By variant name, either measurements or why there are none. */
	variants: Record<string, Measurement | string>;
}

export interface Results {
	cases: MeasuredCase[];

	/** Which code each Flint variant ran. */
	checkouts: string[];

	machine: string[];
	scenarios: MeasuredCase[];

	/**
	 * Names of every variant to measure, in order, unless they were saved before
	 * cases could leave some out.
	 */
	variants?: string[];

	versions: Record<string, string[]>;
	warnings: string[];
}
