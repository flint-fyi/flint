import z from "zod/v4";

import { jsonCodec } from "@flint.fyi/core";

export interface TimedRun {
	/** Time spent on every core, including by child processes. */
	cpuSeconds: number;

	exitCode: number | undefined;

	/** The largest single process's peak, rather than a sum across processes. */
	largestProcessBytes: number | undefined;

	seconds: number;
}

const bytes = z.object({ unit: z.literal("byte"), value: z.number() });
const seconds = z.object({ unit: z.literal("second"), value: z.number() });

const hyperfineResult = jsonCodec(
	z.object({
		results: z.tuple([
			z.object({
				measurements: z
					.array(
						z.object({
							exit_code: z.number().nullish(),
							memory_peak_resident: bytes.optional(),
							time_cpu: seconds,
							time_wall_clock: seconds,
						}),
					)
					.min(1),
			}),
		]),
		schema_version: z.literal(2),
	}),
);

export function parseHyperfine(json: string): TimedRun[] {
	return hyperfineResult.decode(json).results[0].measurements.map((run) => ({
		cpuSeconds: run.time_cpu.value,
		exitCode: run.exit_code ?? undefined,
		largestProcessBytes: run.memory_peak_resident?.value,
		seconds: run.time_wall_clock.value,
	}));
}
