import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";

import { execa } from "execa";

import type { RunContext } from "./observeRun.ts";
import { parseHyperfine, type TimedRun } from "./parseHyperfine.ts";
import { quoteCommand, type Command } from "./quoteCommand.ts";

/**
 * Times a command once, keeping what it printed so that can be checked too.
 * Only the given exit code counts as the linter having worked.
 */
export async function runInHyperfine(
	command: Command,
	{ cwd, environment }: RunContext,
	exitCode: number,
): Promise<TimedRun & { stdout: string }> {
	const directory = await fs.mkdtemp(
		path.join(os.tmpdir(), "flint-performance-"),
	);
	const outputPath = path.join(directory, "output.txt");

	try {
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
				"--output",
				outputPath,
				"--runs",
				"1",
				...(exitCode ? [`--ignore-failure=${exitCode}`] : []),
			],
			{ cwd, env: environment, extendEnv: false },
		);

		return {
			...parseHyperfine(stdout),
			stdout: (await fs.readFile(outputPath)).toString(),
		};
	} finally {
		await fs.rm(directory, { force: true, recursive: true });
	}
}
