import os from "node:os";
import { setTimeout } from "node:timers/promises";

import { execa } from "execa";

import { watchBackground } from "./watchBackground.ts";

export async function describeMachine(): Promise<string[]> {
	const { stdout } = await execa("hyperfine", ["--version"]);

	return [
		`${os.cpus()[0]?.model}, ${os.cpus().length} cores, ${Math.round(os.totalmem() / 1024 ** 3)} GiB, ${os.type()} ${os.release()} ${os.arch()}`,
		`Node.js ${process.version}, ${stdout}`,
		`Load average of ${os
			.loadavg()
			.map((load) => load.toFixed(1))
			.join(", ")} at the start`,
	];
}

/**
 * Finds how many cores are busy before anything is measured.
 */
export async function countBusyCores(): Promise<number> {
	const getBackgroundCores = watchBackground();
	await setTimeout(2000);
	return getBackgroundCores(0);
}
