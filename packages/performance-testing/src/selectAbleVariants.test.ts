import { describe, expect, it } from "vitest";

import {
	describeLeftOutVariants,
	selectAbleVariants,
} from "./selectAbleVariants.ts";
import { createVariants } from "./variants.ts";

const variants = createVariants(["flint"]);
const withoutOxlint = variants.filter(({ name }) => name !== "oxlint");
const onlyOxlint = variants.filter(({ name }) => name === "oxlint");

describe(selectAbleVariants, () => {
	it.each(["1", "common-oxlint", "many-oxlint"])(
		"keeps every variant when the rules are %s",
		(ruleSet) => {
			expect(selectAbleVariants(variants, ruleSet)).toEqual(variants);
		},
	);

	it.each(["common", "many", "charAtComparisons"])(
		"leaves out Oxlint when the rules are %s",
		(ruleSet) => {
			expect(selectAbleVariants(variants, ruleSet)).toEqual(withoutOxlint);
		},
	);

	it("throws when no variant has the rules", () => {
		expect(() => selectAbleVariants(onlyOxlint, "many")).toThrow(
			"No selected variant can be measured with many.",
		);
	});
});

describe(describeLeftOutVariants, () => {
	it("counts missing rules when Oxlint lacks some", () => {
		expect(
			describeLeftOutVariants(variants, ["1", "charAtComparisons"]),
		).toEqual([
			"oxlint isn't measured with charAtComparisons, because it has no equivalent for 1 of its 1 rules.",
		]);
	});

	it("says nothing when Oxlint isn't selected", () => {
		expect(describeLeftOutVariants(withoutOxlint, ["many"])).toEqual([]);
	});
});
