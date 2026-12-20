import { spawn } from "node:child_process";
import path from "node:path";
import { setTimeout } from "node:timers/promises";

import { execa } from "execa";

import {
	findProcessTree,
	listTreeArguments,
	readProcessMemory,
	type ProcessMemory,
	type TreeProcess,
} from "./processTree.ts";
import type { Command } from "./quoteCommand.ts";

export interface ObservedRun {
	/** Names of processes the command started, or undefined without ps. */
	childNames: string[] | undefined;

	exitCode: number | undefined;

	/**
	 * Every process of the run at the moment their memory summed highest, or
	 * undefined where ps is unavailable, such as on Windows.
	 */
	peak: ProcessMemory[] | undefined;

	seconds: number;
	stderr: string;
	stdout: string;
}

export interface RunContext {
	cwd: string;
	environment: NodeJS.ProcessEnv;
}

const treeIntervalMilliseconds = 20;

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
	let peak: ProcessMemory[] = [];
	let tree: TreeProcess[] = [];

	async function watchTree(): Promise<void> {
		while (running && child.pid !== undefined) {
			tree = findProcessTree(
				await listProcesses(listTreeArguments),
				child.pid,
				path.basename(file),
			);

			for (const { name } of tree.slice(1)) {
				childNames.add(name);
			}

			await setTimeout(treeIntervalMilliseconds);
		}
	}

	// Listing only known processes is many times faster than listing every one,
	// which leaves less time for memory to peak unseen between samples.
	async function watchMemory(): Promise<void> {
		while (running) {
			if (tree.length) {
				const sample = readProcessMemory(
					await listProcesses([
						"-o",
						"pid=",
						"-o",
						"rss=",
						"-p",
						tree.map(({ id }) => id).join(","),
					]),
					tree,
				);
				if (sumBytes(sample) > sumBytes(peak)) {
					peak = sample;
				}
			}

			await setTimeout(1);
		}
	}

	const [exit] = await Promise.all([promise, watchTree(), watchMemory()]);

	return {
		...exit,
		childNames: peak.length ? [...childNames].toSorted() : undefined,
		peak: peak.length ? peak : undefined,
		stderr: Buffer.concat(stderr).toString(),
		stdout: Buffer.concat(stdout).toString(),
	};
}

export function sumBytes(processes: readonly ProcessMemory[]): number {
	return processes.reduce((sum, { bytes }) => sum + bytes, 0);
}

async function listProcesses(psArguments: readonly string[]): Promise<string> {
	const result = await execa("ps", psArguments, { reject: false });
	return result.failed ? "" : result.stdout;
}
