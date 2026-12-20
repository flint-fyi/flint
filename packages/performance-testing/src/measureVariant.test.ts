import { beforeEach, describe, expect, it, vi } from "vitest";

import { measureVariant, type MeasureOptions } from "./measureVariant.ts";
import type { ObservedRun } from "./observeRun.ts";

const observeRun = vi.hoisted(() => vi.fn());
const runInHyperfine = vi.hoisted(() => vi.fn());

const execa = vi.hoisted(() => vi.fn());

vi.mock("execa", () => ({ execa }));
vi.mock("./observeRun.ts", async (importOriginal) => ({
	...(await importOriginal<object>()),
	observeRun,
}));
vi.mock("./watchBackground.ts", () => ({
	watchBackground: () => (ownSeconds: number) => 5 - ownSeconds,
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
	largestProcessBytes: 100,
	peak: [
		{ bytes: 100, name: "node" },
		{ bytes: 50, name: "tsc" },
	],
	samples: 20,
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
	stdout: observed.stdout,
};

const reporting = {
	exitCode: 1,
	stdout:
		"  1:1  Bad.  ts/a\n\n\u2716 Found 1 report across 1 file.\n\nFinished in 1s on 2 files with 1 rule.\n",
};

async function measure(overrides?: Partial<MeasureOptions>) {
	return await measureVariant(["flint"], { ...options, ...overrides });
}

describe(measureVariant, () => {
	beforeEach(() => {
		observeRun.mockReset().mockResolvedValue(observed);
		runInHyperfine.mockReset().mockResolvedValue(timed);
		execa.mockReset();
	});

	it("samples 3 runs and times 10 after a warmup when the command is fast", async () => {
		observeRun.mockResolvedValueOnce({ ...observed, peak: [], seconds: 9 });

		const actual = await measure();

		expect(actual.backgroundCores).toBe(3);
		expect(actual.time.seconds).toHaveLength(10);
		expect(actual.memory).toEqual({
			largestProcessBytes: { exact: 110, sampled: 100 },
			mean: 150,
			missedProcesses: [],
			peaks: [observed.peak, observed.peak, observed.peak],
			samples: [20, 20, 20],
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

		expect((await measure({ childNames: undefined })).memory).toBeUndefined();
	});

	it.each([
		["crashes", { exitCode: 1, stderr: "Cannot find module", stdout: "" }],
		["fails after linting", { exitCode: 2 }],
		["is killed", { exitCode: undefined }],
		["reports problems and then fails", { ...reporting, exitCode: 2 }],
	])("throws without timing when the linter %s", async (_, overrides) => {
		observeRun.mockResolvedValue({ ...observed, ...overrides });

		await expect(measure()).rejects.toThrow("Failed with exit code");
		expect(runInHyperfine).not.toHaveBeenCalled();
	});

	it("starts with the error when a crash printed a long stack trace", async () => {
		observeRun.mockResolvedValue({
			...observed,
			exitCode: 1,
			stderr: `file:///cli.js:1\nthrow error;\n\nTypeError: Oops\n${"    at run (file:///cli.js:1:1)\n".repeat(200)}`,
			stdout: "",
		});

		await expect(measure()).rejects.toThrow(
			"Failed with exit code 1:\nTypeError: Oops\n",
		);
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
			"Expected to see [tsc] start, but saw [].",
		);
	});

	it("throws when a native process wasn't expected", async () => {
		await expect(measure({ childNames: [] })).rejects.toThrow(
			"Expected to see [] start, but saw [tsc].",
		);
	});

	it("ignores other processes when checking for native ones", async () => {
		observeRun.mockResolvedValue({
			...observed,
			childNames: ["node-MainThread", "tsc"],
		});

		await expect(measure()).resolves.toBeDefined();
	});

	it("throws when a native process is expected but can't be checked", async () => {
		observeRun.mockResolvedValue({
			...observed,
			childNames: undefined,
			peak: undefined,
		});

		await expect(measure()).rejects.toThrow("without listing processes");
	});

	it("lists a native process when one run's peak leaves it out", async () => {
		observeRun
			.mockResolvedValueOnce(observed)
			.mockResolvedValueOnce(observed)
			.mockResolvedValueOnce({
				...observed,
				childNames: [],
				peak: [{ bytes: 100, name: "node" }],
			});

		const actual = await measure({ childNames: undefined });

		expect(actual.memory?.missedProcesses).toEqual(["tsc"]);
	});

	it("throws when runs report different problems", async () => {
		observeRun
			.mockResolvedValueOnce(observed)
			.mockResolvedValueOnce({ ...observed, ...reporting });

		await expect(measure()).rejects.toThrow("Runs made different reports");
	});

	it("throws when only a timed run crashes", async () => {
		observeRun.mockResolvedValue({ ...observed, ...reporting });
		runInHyperfine
			.mockResolvedValueOnce({ ...timed, ...reporting })
			.mockResolvedValueOnce({ ...timed, exitCode: 1, stdout: "" });

		await expect(measure()).rejects.toThrow("Failed with exit code 1");
	});

	it("prepares before each run when there is a preparation command", async () => {
		const events: string[] = [];
		execa.mockImplementation((command: string) => {
			events.push(command);
		});
		observeRun.mockImplementation(() => {
			events.push("observe");
			return Promise.resolve(observed);
		});
		runInHyperfine.mockImplementation(() => {
			events.push("time");
			return Promise.resolve(timed);
		});

		await measure({ memoryRuns: 1, prepare: "prepare", runs: 1 });

		expect(events).toEqual([
			"prepare",
			"observe",
			"prepare",
			"observe",
			"prepare",
			"time",
		]);
		expect(execa.mock.lastCall?.[1]).toMatchObject({
			env: options.environment,
			extendEnv: false,
		});
	});

	it("throws when ESLint's JSON format lists fewer files than expected", async () => {
		observeRun.mockResolvedValueOnce({
			...observed,
			stdout: '[{"messages":[]}]',
		});

		await expect(measure({ linter: "eslint" })).rejects.toThrow(
			"Linted 1 files instead of 2.",
		);
		expect(observeRun.mock.lastCall?.[0]).toEqual([
			"flint",
			"--format",
			"json",
		]);
	});
});
