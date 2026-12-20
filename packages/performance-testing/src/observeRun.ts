import { spawn } from "node:child_process";
import path from "node:path";

import { execa } from "execa";

import {
	findProcessTree,
	listProcessesArguments,
	type ProcessMemory,
} from "./processTree.ts";
import type { Command } from "./quoteCommand.ts";

export interface ObservedRun {
	/** Names of processes the command started, or undefined without ps. */
	childNames: string[] | undefined;

	exitCode: number | undefined;

	/** The most memory that any one process was seen using. */
	largestProcessBytes: number;

	/**
	 * Every process of the run at the moment their memory summed highest, or
	 * undefined where ps is unavailable, such as on Windows.
	 */
	peak: ProcessMemory[] | undefined;

	/** How many times the processes were listed. */
	samples: number;

	seconds: number;
	stderr: string;
	stdout: string;
}

export interface RunContext {
	cwd: string;
	environment: NodeJS.ProcessEnv;
}

/**
 * Runs a command while sampling the memory of its whole process tree.
 *
 * Sampling competes with the command for CPU, so these runs are kept apart from
 * the ones whose time is reported.
 */
export async function observeRun(
	[file, ...commandArguments]: Command,
	{ cwd, environment }: RunContext,
): Promise<ObservedRun> {
	const start = performance.now();
	const child = spawn(file, commandArguments, {
		cwd,
		env: environment,
		stdio: ["ignore", "pipe", "pipe"],
	});
	const stderr: Buffer[] = [];
	const stdout: Buffer[] = [];
	child.stderr.on("data", (chunk: Buffer) => stderr.push(chunk));
	child.stdout.on("data", (chunk: Buffer) => stdout.push(chunk));

	let running = true;
	const { promise, reject, resolve } =
		Promise.withResolvers<Pick<ObservedRun, "exitCode" | "seconds">>();
	child.once("error", reject);
	child.once("close", (exitCode) => {
		running = false;
		resolve({
			exitCode: exitCode ?? undefined,
			seconds: (performance.now() - start) / 1000,
		});
	});

	const childNames = new Set<string>();
	let largestProcessBytes = 0;
	let peak: ProcessMemory[] = [];
	let samples = 0;

	// Each listing takes long enough that any wait between them can leave a short
	// run's peak, or its native process altogether, unseen.
	async function watchTree(): Promise<void> {
		while (running && child.pid !== undefined) {
			const listed = await execa("ps", listProcessesArguments, {
				reject: false,
			});
			if (listed.failed) {
				peak = [];
				return;
			}

			samples += 1;
			const tree = findProcessTree(
				listed.stdout,
				child.pid,
				path.basename(file),
			);

			for (const { name } of tree.slice(1)) {
				childNames.add(name);
			}

			largestProcessBytes = Math.max(
				largestProcessBytes,
				...tree.map(({ bytes }) => bytes),
			);

			if (sumBytes(tree) > sumBytes(peak)) {
				peak = tree;
			}
		}
	}

	const [exit] = await Promise.all([promise, watchTree()]);

	return {
		...exit,
		childNames: peak.length ? [...childNames].toSorted() : undefined,
		largestProcessBytes,
		peak: peak.length ? peak : undefined,
		samples,
		stderr: Buffer.concat(stderr).toString(),
		stdout: Buffer.concat(stdout).toString(),
	};
}

export function sumBytes(processes: readonly ProcessMemory[]): number {
	return processes.reduce((sum, { bytes }) => sum + bytes, 0);
}
