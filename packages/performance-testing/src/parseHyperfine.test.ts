import { describe, expect, it } from "vitest";

import { parseHyperfine } from "./parseHyperfine.ts";

const run = {
	exit_code: 1,
	memory_peak_resident: { unit: "byte", value: 131_072_000 },
	time_cpu: { unit: "second", value: 2.5 },
	time_wall_clock: { unit: "second", value: 1_234_567e-6 },
};

function createExport(...measurements: unknown[]) {
	return JSON.stringify({ results: [{ measurements }], schema_version: 2 });
}

describe(parseHyperfine, () => {
	it("keeps every run unrounded when given a schema 2 export", () => {
		expect(parseHyperfine(createExport(run, { ...run, exit_code: 0 }))).toEqual(
			[
				{
					cpuSeconds: 2.5,
					exitCode: 1,
					largestProcessBytes: 131_072_000,
					seconds: 1_234_567e-6,
				},
				{
					cpuSeconds: 2.5,
					exitCode: 0,
					largestProcessBytes: 131_072_000,
					seconds: 1_234_567e-6,
				},
			],
		);
	});

	it("leaves memory and the exit code undefined when the platform has neither", () => {
		expect(
			parseHyperfine(
				createExport({
					exit_code: null,
					time_cpu: run.time_cpu,
					time_wall_clock: run.time_wall_clock,
				}),
			),
		).toEqual([
			{
				cpuSeconds: 2.5,
				exitCode: undefined,
				largestProcessBytes: undefined,
				seconds: 1_234_567e-6,
			},
		]);
	});

	it("throws when given a schema 1 export", () => {
		expect(() => parseHyperfine('{"results":[{"mean":1}]}')).toThrow(
			"schema_version",
		);
	});

	it("throws when there are no runs", () => {
		expect(() => parseHyperfine(createExport())).toThrow("measurements");
	});

	it("throws when a time is in an unexpected unit", () => {
		expect(() =>
			parseHyperfine(
				createExport({ ...run, time_wall_clock: { unit: "ms", value: 500 } }),
			),
		).toThrow("unit");
	});
});
