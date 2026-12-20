import os from "node:os";

import { describe, expect, it, vi } from "vitest";

import { watchBackground } from "./watchBackground.ts";

describe(watchBackground, () => {
	it("gives the cores that other work kept busy when the benchmark used some too", () => {
		const createCpus = (user: number) =>
			[1, 2].map(() => ({
				model: "",
				speed: 0,
				times: { idle: 1234, irq: 0, nice: 0, sys: 1000, user },
			}));
		vi.spyOn(os, "cpus")
			.mockReturnValueOnce(createCpus(0))
			.mockReturnValueOnce(createCpus(4000));
		vi.spyOn(performance, "now")
			.mockReturnValueOnce(0)
			.mockReturnValueOnce(4000);

		expect(watchBackground()(2)).toBe(1.5);
	});
});
