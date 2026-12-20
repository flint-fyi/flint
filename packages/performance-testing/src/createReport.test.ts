import { describe, expect, it } from "vitest";

import { createReport, formatMemory } from "./createReport.ts";
import type { Measurement } from "./measureVariant.ts";
import type { MeasuredCase, Results } from "./results.ts";

const mebibyte = 1024 ** 2;

function createMeasurement(
	mean: number,
	{ runs = 10, ...rest }: Partial<Measurement> & { runs?: number } = {},
): Measurement {
	return {
		backgroundCores: 0.2,
		memory: {
			largestProcessBytes: { exact: 100 * mebibyte, sampled: 98 * mebibyte },
			mean: 150 * mebibyte,
			missedProcesses: [],
			peaks: [
				[
					{ bytes: 90 * mebibyte, name: "node" },
					{ bytes: 50 * mebibyte, name: "tsc" },
				],
				[
					{ bytes: 110 * mebibyte, name: "node" },
					{ bytes: 50 * mebibyte, name: "tsc" },
				],
			],
			samples: [20, 20],
			seconds: [mean, mean],
			standardDeviation: 10 * mebibyte,
		},
		reports: { "ts/forInArrays": 1 },
		ruleCount: undefined,
		time: {
			cpuSeconds: Array.from({ length: runs }, () => mean),
			mean,
			seconds: Array.from({ length: runs }, () => mean),
			standardDeviation: 0.004,
		},
		...rest,
	};
}

function report(cases: MeasuredCase[], overrides?: Partial<Results>): string {
	return createReport(
		{
			cases,
			checkouts: [],
			machine: [],
			scenarios: [],
			versions: {},
			warnings: [],
			...overrides,
		},
		undefined,
	);
}

const eslintReports = { "@typescript-eslint/no-for-in-array": 1 };

describe(createReport, () => {
	it("compares the candidate with each reference when reports match", () => {
		expect(
			report([
				{
					labels: ["2", "1"],
					rules: "1",
					variants: {
						flint: createMeasurement(0.2284),
						"flint@main": createMeasurement(0.4632),
						tseslint: createMeasurement(1.5717, { reports: eslintReports }),
					},
				},
			]),
		).toMatchInlineSnapshot(`
			"Each time is the mean of 10 runs.

			Peak memory is summed across every process of the linter, with the mean for each name in parentheses, from separate runs (2).

			| files | rules | flint time | flint@main time | tseslint time | Δ flint vs flint@main | Δ flint vs tseslint |
			| --- | --- | --- | --- | --- | --- | --- |
			| 2 | 1 | 228 ms ± 4 ms | 463 ms ± 4 ms | 1.57 s ± 0.00 s | -50.7% | -85.5% |

			| files | rules | flint peak memory | flint@main peak memory | tseslint peak memory | Δ flint vs flint@main | Δ flint vs tseslint |
			| --- | --- | --- | --- | --- | --- | --- |
			| 2 | 1 | 150 MiB ± 10 MiB (node 100 + tsc 50) | 150 MiB ± 10 MiB (node 100 + tsc 50) | 150 MiB ± 10 MiB (node 100 + tsc 50) | 0.0% | 0.0% |"
		`);
	});

	it("matches up rules when linters name them differently", () => {
		const actual = report([
			{
				labels: ["2", "1"],
				rules: "1",
				variants: {
					flint: createMeasurement(1),
					oxlint: createMeasurement(1, {
						reports: { "typescript/no-for-in-array": 1 },
					}),
					tseslint: createMeasurement(1, { reports: eslintReports }),
				},
			},
		]);

		expect(actual).not.toContain("Differing reports");
	});

	it("keeps the last variant as the candidate when the first case leaves out another", () => {
		const actual = report([
			{
				labels: ["2", "common (128)"],
				rules: "common",
				variants: {
					tseslint: createMeasurement(2, { reports: eslintReports }),
					// eslint-disable-next-line perfectionist/sort-objects -- Variants are in the order they're measured in.
					"flint@main": createMeasurement(1),
				},
			},
			{
				labels: ["2", "1"],
				rules: "1",
				variants: {
					tseslint: createMeasurement(2, { reports: eslintReports }),
					// eslint-disable-next-line perfectionist/sort-objects -- Variants are in the order they're measured in.
					oxlint: createMeasurement(0.5, {
						reports: { "typescript/no-for-in-array": 1 },
					}),
					// eslint-disable-next-line perfectionist/sort-objects -- Variants are in the order they're measured in.
					"flint@main": createMeasurement(1),
				},
			},
		]);

		expect(actual).toContain(
			"| files | rules | tseslint time | oxlint time | flint@main time | Δ flint@main vs tseslint | Δ flint@main vs oxlint |",
		);
	});

	it("marks run counts when some variants had fewer runs", () => {
		const actual = report([
			{
				labels: ["2", "1"],
				rules: "1",
				variants: {
					flint: createMeasurement(1),
					tseslint: createMeasurement(20, { runs: 3 }),
				},
			},
		]);

		expect(actual).toContain("| 1.00 s ± 0.00 s | 20.00 s ± 0.00 s (3) |");
	});

	it("gives no change when a reference failed", () => {
		const actual = report([
			{
				labels: ["2", "1"],
				rules: "1",
				variants: {
					flint: createMeasurement(1),
					tseslint: "Failed with exit code 2:\nOops",
				},
			},
		]);

		expect(actual).toContain("| 2 | 1 | 1.00 s ± 0.00 s | failed |  |");
		expect(actual).toContain(
			"- tseslint in 2 / 1 failed: Failed with exit code 2: Oops",
		);
	});

	it("marks changes and lists rules when variants reported differently", () => {
		const actual = report([
			{
				labels: ["2", "common (128)"],
				rules: "common",
				variants: {
					flint: createMeasurement(1),
					tseslint: createMeasurement(2, {
						reports: { ...eslintReports, "one-var": 375 },
					}),
				},
			},
		]);

		expect(actual).toContain("| -50.0%\\* |");
		expect(actual).toContain(
			"| 2 / common (128) | singleVariableDeclarations | 0 | 375 |",
		);
		expect(actual).not.toContain("| forInArrays |");
	});

	it("warns when the machine was busy or sampling missed the peak", () => {
		const measurement = createMeasurement(1, { backgroundCores: 2.34 });
		const actual = report([
			{
				labels: ["2", "1"],
				rules: "1",
				variants: {
					flint: {
						...measurement,
						memory: measurement.memory && {
							...measurement.memory,
							largestProcessBytes: {
								exact: 120 * mebibyte,
								sampled: 110 * mebibyte,
							},
						},
					},
				},
			},
		]);

		expect(actual).toContain(
			"- flint in 2 / 1 was timed while other work kept 2.3 cores busy.",
		);
		expect(actual).toContain(
			"- flint in 2 / 1 had a process that used 120 MiB, of which sampling only saw 110 MiB.",
		);
	});

	it("marks changes when variants ran different numbers of a preset's rules", () => {
		const actual = report([], {
			scenarios: [
				{
					labels: ["Vue"],
					rules: undefined,
					variants: {
						flint: createMeasurement(1, { ruleCount: 1 }),
						"flint@main": createMeasurement(2, { ruleCount: 41 }),
					},
				},
			],
		});

		expect(actual).toContain("| -50.0%\\* |");
		expect(actual).toContain("| Vue | (rules run) | 1 | 41 |");
	});

	it("warns when no variant reported anything", () => {
		const silent = { labels: ["2", "deprecated (1)"], rules: "deprecated" };
		const unreported = createMeasurement(1, { reports: {} });
		const warning =
			"- Nothing was reported in 2 / deprecated (1), so nothing shows that its rules worked.";

		expect(
			report([
				{ ...silent, variants: { flint: unreported, tseslint: unreported } },
			]),
		).toContain(warning);
		expect(
			report([
				{
					...silent,
					variants: { flint: unreported, tseslint: createMeasurement(1) },
				},
			]),
		).not.toContain(warning);
	});

	it("warns when a run had too few samples to find its peak", () => {
		const measurement = createMeasurement(1);
		const actual = report([
			{
				labels: ["2", "1"],
				rules: "1",
				variants: {
					flint: {
						...measurement,
						memory: measurement.memory && {
							...measurement.memory,
							samples: [20, 3],
						},
					},
				},
			},
		]);

		expect(actual).toContain(
			"- flint in 2 / 1 only had its memory sampled 3 times in a run, so it could have used more.",
		);
	});

	it("warns when sampling missed a native process", () => {
		const measurement = createMeasurement(1);
		const actual = report([
			{
				labels: ["2", "1"],
				rules: "1",
				variants: {
					flint: {
						...measurement,
						memory: measurement.memory && {
							...measurement.memory,
							missedProcesses: ["tsc"],
						},
					},
				},
			},
		]);

		expect(actual).toContain(
			"- flint in 2 / 1 used more memory than listed, because sampling missed tsc in at least one run.",
		);
	});

	it("includes scenarios, warnings, and the environment when there are some", () => {
		const actual = report([], {
			checkouts: ["flint: abc on example"],
			machine: ["Apple M1"],
			scenarios: [
				{
					labels: ["Vue"],
					rules: undefined,
					variants: { flint: createMeasurement(1, { backgroundCores: 1.6 }) },
				},
			],
			versions: { eslint: ["eslint@1.2.3"] },
			warnings: ["Example warning."],
		});

		expect(actual).toContain("| Vue | 1.00 s ± 0.00 s |");
		expect(actual).toContain("- Example warning.\n- flint in Vue was timed");
		expect(actual).toContain(
			"- Apple M1\n- flint: abc on example\n- eslint: `eslint@1.2.3`",
		);
	});

	it("averages a process over every run when some runs didn't have it", () => {
		const { memory } = createMeasurement(1);

		expect(
			memory &&
				formatMemory({
					...memory,
					peaks: [
						[{ bytes: 90 * mebibyte, name: "node" }],
						[
							{ bytes: 110 * mebibyte, name: "node" },
							{ bytes: 50 * mebibyte, name: "tsc" },
						],
					],
				}),
		).toBe("150 MiB ± 10 MiB (node 100 + tsc 25)");
	});

	it("shows memory as unavailable when the platform can't list processes", () => {
		expect(
			report([
				{
					labels: ["2", "1"],
					rules: "1",
					variants: { flint: createMeasurement(1, { memory: undefined }) },
				},
			]),
		).toContain("| 2 | 1 | unavailable |");
	});
});
