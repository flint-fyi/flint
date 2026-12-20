import os from "node:os";

/**
 * Starts watching how busy the machine is with anything but the benchmark.
 * The returned function takes the CPU time that the benchmark used meanwhile,
 * and gives the average number of cores that everything else kept busy.
 */
export function watchBackground(): (ownSeconds: number) => number {
	const start = performance.now();
	const startBusy = getBusySeconds();

	return (ownSeconds) =>
		Math.max(0, getBusySeconds() - startBusy - ownSeconds) /
		((performance.now() - start) / 1000);
}

function getBusySeconds(): number {
	return (
		os
			.cpus()
			.reduce(
				(sum, { times }) =>
					sum + times.irq + times.nice + times.sys + times.user,
				0,
			) / 1000
	);
}
