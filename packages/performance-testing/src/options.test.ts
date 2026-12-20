import path from "node:path";

import { describe, expect, it } from "vitest";

import {
	createComparison,
	currentCheckout,
	parseGenerateOptions,
	parseMeasureOptions,
	parseReportOptions,
	selectRequested,
} from "./options.ts";
import { defaultTestCases } from "./testCases.ts";

describe(createComparison, () => {
	it("compares this checkout when it was measured", () => {
		expect(
			createComparison(["tseslint", "flint", "flint@main"], undefined),
		).toEqual({ candidate: "flint", references: ["tseslint", "flint@main"] });
	});

	it("compares the last variant when this checkout wasn't measured", () => {
		expect(
			createComparison(["tseslint", "tseslint-tsgo"], ["tseslint"]),
		).toEqual({ candidate: "tseslint-tsgo", references: ["tseslint"] });
	});

	it("throws when a reference wasn't measured", () => {
		expect(() =>
			createComparison(["tseslint", "flint"], ["flint@mian"]),
		).toThrow("Unknown --references: flint@mian. Available: tseslint.");
	});
});

describe(parseGenerateOptions, () => {
	it("uses the default cases and this checkout when given nothing", () => {
		expect(parseGenerateOptions([])).toEqual({
			checkouts: [currentCheckout],
			...defaultTestCases,
		});
	});

	it("adds each checkout when given several", () => {
		expect(
			parseGenerateOptions([
				"--flint",
				"main=/repos/flint-main",
				"--flint",
				"tsgo=/repos/a=b",
				"--files=2,128",
				"--rules=extra,deprecated",
			]),
		).toEqual({
			checkouts: [
				currentCheckout,
				{ name: "flint@main", path: path.resolve("/repos/flint-main") },
				{ name: "flint@tsgo", path: path.resolve("/repos/a=b") },
			],
			files: [2, 128],
			rules: ["extra", "deprecated"],
		});
	});

	it.each([
		["a checkout has no label", ["--flint", "/repos/flint"], "label=path"],
		[
			"two labels only differ by case",
			["--flint", "a=/b", "--flint", "A=/c"],
			"its own label",
		],
		["a rule is unknown", ["--rules", "missing"], "Unknown rules: missing"],
		["a file count isn't one", ["--files", "0"], "positive whole number"],
	])("throws when %s", (_, commandArguments, message) => {
		expect(() => parseGenerateOptions(commandArguments)).toThrow(message);
	});
});

describe(parseMeasureOptions, () => {
	it("parses lists and counts when given every option", () => {
		expect(
			parseMeasureOptions([
				"--files=2",
				"--memory-runs=1",
				"--references=flint@main",
				"--rules=1",
				"--runs=4",
				"--scenarios=none",
				"--variants=flint,tseslint",
			]),
		).toEqual({
			files: [2],
			memoryRuns: 1,
			references: ["flint@main"],
			rules: ["1"],
			runs: 4,
			scenarios: [],
			variants: ["flint", "tseslint"],
		});
	});

	it("throws when given an unknown option", () => {
		expect(() => parseMeasureOptions(["--run=4"])).toThrow("--run");
	});
});

describe(parseReportOptions, () => {
	it("throws when not given exactly one results file", () => {
		expect(() => parseReportOptions([])).toThrow("one results file");
		expect(() => parseReportOptions(["a", "b"])).toThrow("one results file");
	});
});

describe(selectRequested, () => {
	it("keeps the available order when several are requested", () => {
		expect(selectRequested(["a", "b", "c"], ["c", "a"], "--x", String)).toEqual(
			["a", "c"],
		);
	});

	it("keeps everything when nothing is requested", () => {
		expect(selectRequested(["a", "b"], undefined, "--x", String)).toEqual([
			"a",
			"b",
		]);
	});

	it("throws with what is available when a request is unknown", () => {
		expect(() => selectRequested(["a"], ["b"], "--x", String)).toThrow(
			"Unknown --x: b. Available: a.",
		);
	});
});
