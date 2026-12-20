import { isDeepStrictEqual } from "node:util";

import { execa } from "execa";

import {
	observeRun,
	sumBytes,
	type ObservedRun,
	type RunContext,
} from "./observeRun.ts";
import type { TimedRun } from "./parseHyperfine.ts";
import {
	countReports,
	parseESLintJson,
	parseReports,
	type Linter,
	type ParsedReports,
} from "./parseReports.ts";
import type { ProcessMemory } from "./processTree.ts";
import type { Command } from "./quoteCommand.ts";
import { runInHyperfine } from "./runInHyperfine.ts";
import { summarize, type Summary } from "./summarize.ts";
import { nativeProcessNames } from "./variants.ts";
import { watchBackground } from "./watchBackground.ts";

export interface Measurement {
	/** Average number of cores that unrelated work kept busy during timing. */
	backgroundCores: number;

	memory: MemoryMeasurement | undefined;

	/** Reports made by each rule, by the linter's name for the rule. */
	reports: Record<string, number>;

	/** How many rules ran, if the linter says. */
	ruleCount: number | undefined;

	time: Summary & { cpuSeconds: number[]; seconds: number[] };
}

export interface MeasureOptions extends RunContext {
	/** Names of native processes the linter should start, if that's known. */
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
	 * Mean peak of the largest process alone: exactly, in the timed runs, and as
	 * sampled. Samples well below the exact peak must have missed it.
	 */
	largestProcessBytes: { exact: number | undefined; sampled: number };

	/** Native processes that the peak of at least one run leaves out. */
	missedProcesses: string[];

	/** Each run's processes, at the moment their memory summed highest. */
	peaks: ProcessMemory[][];

	/** How many times each run's processes were listed. */
	samples: number[];

	/** How long the runs took while sampled, to compare with the timed ones. */
	seconds: number[];
}

interface CheckableRun {
	exitCode: number | undefined;
	stderr?: string;
	stdout: string;
}

/** Commands at least this slow get fewer runs. */
const slowSeconds = 10;

/**
 * Measures one linter in one case: first checking that it lints everything,
 * then sampling its memory, then timing it without anything else attached.
 * @throws If any run didn't lint everything it should have.
 */
export async function measureVariant(
	command: Command,
	options: MeasureOptions,
): Promise<Measurement> {
	const { childNames, linter } = options;

	// The first run fills caches, such as Node.js's compile cache, so it's only
	// checked. ESLint only says how many files it linted in its JSON format.
	await prepareRun(options);
	const warmup = await observeRun(
		linter === "eslint" ? [...command, "--format", "json"] : command,
		options,
	);
	const { ruleCount, rules: reports } = checkRun(
		warmup,
		linter === "eslint"
			? parseESLintJson(warmup.stdout)
			: parseReports(linter, warmup.stdout),
		options,
	);

	const slow = warmup.seconds >= slowSeconds;
	const memoryRuns = options.memoryRuns ?? (slow ? 2 : 3);
	const runs = options.runs ?? (slow ? 3 : 10);

	function checkRepeated(run: CheckableRun): void {
		const { rules: repeated } = checkRun(
			run,
			parseReports(linter, run.stdout),
			options,
		);
		if (!isDeepStrictEqual(repeated, reports)) {
			throw new Error(
				`Runs made different reports: ${JSON.stringify([reports, repeated])}`,
			);
		}
	}

	const observed: ObservedRun[] = [];
	while (observed.length < memoryRuns) {
		await prepareRun(options);
		const run = await observeRun(command, options);
		checkRepeated(run);
		checkChildNames(run, childNames);
		observed.push(run);
	}

	const backgroundCores: number[] = [];
	const timed: TimedRun[] = [];
	while (timed.length < runs) {
		await prepareRun(options);
		const getBackgroundCores = watchBackground();
		const { stdout, ...run } = await runInHyperfine(command, options);
		backgroundCores.push(getBackgroundCores(run.cpuSeconds));
		checkRepeated({ ...run, stdout });
		timed.push(run);
	}

	const seconds = timed.map((run) => run.seconds);

	return {
		backgroundCores: summarize(backgroundCores).mean,
		memory: summarizeMemory(observed, timed),
		reports,
		ruleCount,
		time: {
			...summarize(seconds),
			cpuSeconds: timed.map((run) => run.cpuSeconds),
			seconds,
		},
	};
}

function checkChildNames(
	{ childNames: started }: ObservedRun,
	expected: readonly string[] | undefined,
): void {
	if (!expected || (!started && !expected.length)) {
		return;
	}

	if (!started) {
		throw new Error(
			`Can't check that ${expected.join(", ")} started without listing processes.`,
		);
	}

	const native = started.filter(isNativeProcess);
	if (!isDeepStrictEqual(native, expected)) {
		throw new Error(
			`Expected to see [${expected.join(", ")}] start, but saw [${native.join(", ")}].`,
		);
	}
}

/**
 * Gives what a run reported.
 * @throws If the run crashed, or didn't lint everything.
 */
function checkRun(
	{ exitCode, stderr, stdout }: CheckableRun,
	parsed: ParsedReports | undefined,
	{ files, ruleCount }: MeasureOptions,
): ParsedReports {
	if (!parsed || exitCode !== (countReports(parsed.rules) ? 1 : 0)) {
		const output = stderr || stdout;
		const errorStart = Math.max(0, output.search(/^.*Error/m));
		throw new Error(
			`Failed with exit code ${exitCode}:\n${output.slice(errorStart, errorStart + 2000)}`,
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

	return parsed;
}

function isNativeProcess(name: string): boolean {
	return nativeProcessNames.includes(name);
}

async function prepareRun({
	cwd,
	environment,
	prepare,
}: MeasureOptions): Promise<void> {
	if (prepare) {
		await execa(prepare, {
			cwd,
			env: environment,
			extendEnv: false,
			shell: true,
		});
	}
}

function summarizeMemory(
	observed: readonly ObservedRun[],
	timed: readonly TimedRun[],
): MemoryMeasurement | undefined {
	const peaks = observed.flatMap(({ peak }) => (peak ? [peak] : []));
	if (!peaks.length) {
		return undefined;
	}

	const largest = timed.flatMap(({ largestProcessBytes }) =>
		largestProcessBytes === undefined ? [] : [largestProcessBytes],
	);
	const started = new Set(
		observed.flatMap(({ childNames = [] }) => childNames),
	);

	return {
		...summarize(peaks.map(sumBytes)),
		largestProcessBytes: {
			exact: largest.length ? summarize(largest).mean : undefined,
			sampled: summarize(
				observed.map(({ largestProcessBytes }) => largestProcessBytes),
			).mean,
		},
		missedProcesses: [...started].filter(
			(name) =>
				isNativeProcess(name) &&
				peaks.some((peak) => peak.every((process) => process.name !== name)),
		),
		peaks,
		samples: observed.map(({ samples }) => samples),
		seconds: observed.map(({ seconds }) => seconds),
	};
}
