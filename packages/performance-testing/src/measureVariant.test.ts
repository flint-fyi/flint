import { beforeEach, describe, expect, it, vi } from "vitest";

import { measureVariant, type MeasureOptions } from "./measureVariant.ts";
import type { ObservedRun } from "./observeRun.ts";

const observeRun = vi.hoisted(() => vi.fn());
const runInHyperfine = vi.hoisted(() => vi.fn());

vi.mock("./observeRun.ts", async (importOriginal) => ({
	...(await importOriginal<object>()),
	observeRun,
}));
vi.mock("./runInHyperfine.ts", () => ({ runInHyperfine }));

const options: MeasureOptions = {
	childNames: ["tsc"],
	cwd: ".",
	environment: {},
	files: 2,
	linter: "flint",
	memoryRuns: undefined,
	prepare: undefined,
	ruleCount: 1,
	runs: undefined,
};

const observed: ObservedRun = {
	childNames: ["tsc"],
	exitCode: 0,
	peak: [
		{ bytes: 100, name: "node" },
		{ bytes: 50, name: "tsc" },
	],
	seconds: 1,
	stderr: "",
	stdout:
		"No linting issues found.\n\nFinished in 1s on 2 files with 1 rule.\n",
};

const timed = {
	cpuSeconds: 2,
	exitCode: 0,
	largestProcessBytes: 110,
	seconds: 0.9,
};

async function measure(overrides?: Partial<MeasureOptions>) {
	return await measureVariant(["flint"], { ...options, ...overrides });
}

describe(measureVariant, () => {
	beforeEach(() => {
		observeRun.mockReset().mockResolvedValue(observed);
		runInHyperfine
			.mockReset()
			.mockImplementation((_command, { runs }) =>
				Promise.resolve(Array.from({ length: runs }, () => timed)),
			);
	});

	it("samples 3 runs and times 10 when the command is fast", async () => {
		const actual = await measure();

		expect(actual.time.seconds).toHaveLength(10);
		expect(actual.memory).toEqual({
			largestProcessBytes: 110,
			mean: 150,
			peaks: [observed.peak, observed.peak, observed.peak],
			seconds: [1, 1, 1],
			standardDeviation: 0,
		});
	});

	it("samples 2 runs and times 3 when the command is slow", async () => {
		observeRun.mockResolvedValue({ ...observed, seconds: 10 });

		const actual = await measure();

		expect(actual.memory?.peaks).toHaveLength(2);
		expect(actual.time.seconds).toHaveLength(3);
	});

	it("uses the requested numbers of runs when the command is slow", async () => {
		observeRun.mockResolvedValue({ ...observed, seconds: 10 });

		const actual = await measure({ memoryRuns: 1, runs: 5 });

		expect(actual.memory?.peaks).toHaveLength(1);
		expect(actual.time.seconds).toHaveLength(5);
	});

	it("has no memory when processes can't be listed", async () => {
		observeRun.mockResolvedValue({
			...observed,
			childNames: undefined,
			peak: undefined,
		});

		expect((await measure()).memory).toBeUndefined();
	});

	it.each([
		["crashes", { exitCode: 1, stderr: "Cannot find module", stdout: "" }],
		["fails after linting", { exitCode: 2 }],
		["is killed", { exitCode: undefined }],
	])("throws without timing when the linter %s", async (_, overrides) => {
		observeRun.mockResolvedValue({ ...observed, ...overrides });

		await expect(measure()).rejects.toThrow("Failed with exit code");
		expect(runInHyperfine).not.toHaveBeenCalled();
	});

	it("throws when fewer files or rules than expected were linted", async () => {
		await expect(measure({ files: 3 })).rejects.toThrow(
			"Linted 2 files instead of 3.",
		);
		await expect(measure({ ruleCount: 5 })).rejects.toThrow(
			"Ran 1 rules instead of 5.",
		);
	});

	it("throws when the expected native process never started", async () => {
		observeRun.mockResolvedValue({ ...observed, childNames: [] });

		await expect(measure()).rejects.toThrow(
			"Expected to start [tsc], but started [].",
		);
	});

	it("throws when runs report different problems", async () => {
		observeRun.mockResolvedValueOnce(observed).mockResolvedValueOnce({
			...observed,
			exitCode: 1,
			stdout:
				"  1:1  Bad.  ts/a\n\n\u2716 Found 1 report across 1 file.\n\nFinished in 1s on 2 files with 1 rule.\n",
		});

		await expect(measure()).rejects.toThrow("Runs made different reports");
	});

	it("throws when a timed run exits differently", async () => {
		runInHyperfine.mockResolvedValue([timed, { ...timed, exitCode: 1 }]);

		await expect(measure()).rejects.toThrow(
			"Expected each timed run to exit with 0, not 0, 1.",
		);
	});
});
