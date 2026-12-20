import { isDeepStrictEqual } from "node:util";

import { execa } from "execa";

import { observeRun, sumBytes, type RunContext } from "./observeRun.ts";
import type { TimedRun } from "./parseHyperfine.ts";
import { countReports, parseReports, type Linter } from "./parseReports.ts";
import type { ProcessMemory } from "./processTree.ts";
import type { Command } from "./quoteCommand.ts";
import { runInHyperfine } from "./runInHyperfine.ts";
import { summarize, type Summary } from "./summarize.ts";
import { watchBackground } from "./watchBackground.ts";

export interface Measurement {
	/** Average number of cores that unrelated work kept busy during timing. */
	backgroundCores: number | undefined;

	memory: MemoryMeasurement | undefined;

	/** Reports made by each rule, by the linter's name for the rule. */
	reports: Record<string, number>;

	time: Summary & { cpuSeconds: number[]; seconds: number[] };
}

export interface MeasureOptions extends RunContext {
	/** Names of processes the linter should start, if that's known. */
	childNames: readonly string[] | undefined;

	/** How many files the linter should say it linted, if it says. */
	files: number;

	linter: Linter;

	/** Overrides the number of runs whose memory is sampled. */
	memoryRuns: number | undefined;

	/** A shell command run before each run, outside of its measurements. */
	prepare: string | undefined;

	/** How many rules the linter should say it ran, if it says and it's known. */
	ruleCount: number | undefined;

	/** Overrides the number of timed runs. */
	runs: number | undefined;
}

export interface MemoryMeasurement extends Summary {
	/**
	 * Mean exact peak of the largest process alone during the timed runs.
	 * Samples well below it must have missed the real peak.
	 */
	largestProcessBytes: number | undefined;

	/** Each run's processes, at the moment their memory summed highest. */
	peaks: ProcessMemory[][];

	/** How long the runs took while sampled, to compare with the timed ones. */
	seconds: number[];
}

interface CheckedRun {
	exitCode: number;
	peak: ProcessMemory[] | undefined;
	reports: Record<string, number>;
	seconds: number;
}

/** Commands at least this slow get fewer runs. */
const slowSeconds = 10;

/**
 * Measures one linter in one case: first sampling its memory and checking what
 * it reports, then timing it without anything else attached.
 * @throws If any run didn't lint everything it should have.
 */
export async function measureVariant(
	command: Command,
	options: MeasureOptions,
): Promise<Measurement> {
	const first = await observeOnce(command, options);
	const slow = first.seconds >= slowSeconds;
	const observed = [first];

	while (observed.length < (options.memoryRuns ?? (slow ? 2 : 3))) {
		observed.push(await observeOnce(command, options));
	}

	const reported = observed.map(({ reports }) => reports);
	if (reported.some((reports) => !isDeepStrictEqual(reports, first.reports))) {
		throw new Error(`Runs made different reports: ${JSON.stringify(reported)}`);
	}

	const getBackgroundCores = watchBackground();

	// The observed runs double as warmups.
	const timed = await runInHyperfine(command, {
		...options,
		exitCode: first.exitCode,
		runs: options.runs ?? (slow ? 3 : 10),
	});
	const cpuSeconds = timed.map((run) => run.cpuSeconds);
	const backgroundCores = getBackgroundCores(
		cpuSeconds.reduce((sum, value) => sum + value, 0),
	);

	const exitCodes = timed.map(({ exitCode }) => exitCode);
	if (exitCodes.some((exitCode) => exitCode !== first.exitCode)) {
		throw new Error(
			`Expected each timed run to exit with ${first.exitCode}, not ${exitCodes.join(", ")}.`,
		);
	}

	const seconds = timed.map((run) => run.seconds);

	return {
		// Preparing also keeps cores busy, without being in Hyperfine's CPU times.
		backgroundCores: options.prepare ? undefined : backgroundCores,
		memory: summarizeMemory(observed, timed),
		reports: first.reports,
		time: { ...summarize(seconds), cpuSeconds, seconds },
	};
}

async function observeOnce(
	command: Command,
	options: MeasureOptions,
): Promise<CheckedRun> {
	const { childNames, cwd, environment, files, linter, prepare, ruleCount } =
		options;

	if (prepare) {
		await execa(prepare, {
			cwd,
			env: environment,
			extendEnv: false,
			shell: true,
		});
	}

	const run = await observeRun(command, options);
	const parsed = parseReports(linter, run.stdout);

	if (!parsed || run.exitCode !== (countReports(parsed.rules) ? 1 : 0)) {
		throw new Error(
			`Failed with exit code ${run.exitCode}:\n${(run.stderr || run.stdout).slice(-2000)}`,
		);
	}

	if (parsed.files !== undefined && parsed.files !== files) {
		throw new Error(`Linted ${parsed.files} files instead of ${files}.`);
	}

	if (
		parsed.ruleCount !== undefined &&
		ruleCount !== undefined &&
		parsed.ruleCount !== ruleCount
	) {
		throw new Error(`Ran ${parsed.ruleCount} rules instead of ${ruleCount}.`);
	}

	if (
		childNames &&
		run.childNames &&
		!isDeepStrictEqual(run.childNames, childNames)
	) {
		throw new Error(
			`Expected to start [${childNames.join(", ")}], but started [${run.childNames.join(", ")}].`,
		);
	}

	return {
		exitCode: run.exitCode,
		peak: run.peak,
		reports: parsed.rules,
		seconds: run.seconds,
	};
}

function summarizeMemory(
	observed: readonly CheckedRun[],
	timed: readonly TimedRun[],
): MemoryMeasurement | undefined {
	const peaks = observed.flatMap(({ peak }) => (peak ? [peak] : []));
	if (!peaks.length) {
		return undefined;
	}

	const largest = timed.flatMap(({ largestProcessBytes }) =>
		largestProcessBytes === undefined ? [] : [largestProcessBytes],
	);

	return {
		...summarize(peaks.map(sumBytes)),
		largestProcessBytes: largest.length ? summarize(largest).mean : undefined,
		peaks,
		seconds: observed.map(({ seconds }) => seconds),
	};
}
