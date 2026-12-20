import { execa } from "execa";

import type { RunContext } from "./observeRun.ts";
import { parseHyperfine, type TimedRun } from "./parseHyperfine.ts";
import { quoteCommand, type Command } from "./quoteCommand.ts";

export interface HyperfineOptions extends RunContext {
	/** The only exit code that counts as the linter having worked. */
	exitCode: number;

	/** A shell command run before each measured run. */
	prepare: string | undefined;

	runs: number;
}

export async function runInHyperfine(
	command: Command,
	{ cwd, environment, exitCode, prepare, runs }: HyperfineOptions,
): Promise<TimedRun[]> {
	const { stdout } = await execa(
		"hyperfine",
		[
			quoteCommand(command),
			"--shell=none",
			"--metrics",
			"time_wall_clock:ms,memory_peak_resident:MiB",
			"--export-json",
			"-",
			"--style=none",
			"--runs",
			runs.toString(),
			...(exitCode ? [`--ignore-failure=${exitCode}`] : []),
			// Hyperfine runs preparation commands in a shell even with --shell=none.
			...(prepare ? ["--prepare", prepare] : []),
		],
		{ cwd, env: environment, extendEnv: false },
	);

	return parseHyperfine(stdout);
}
