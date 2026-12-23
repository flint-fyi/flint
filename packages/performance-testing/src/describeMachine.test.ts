import { describe, expect, it, vi } from "vitest";

import { countBusyCores, describeMachine } from "./describeMachine.ts";

vi.mock("execa", () => ({
	execa: vi.fn(() => Promise.resolve({ stdout: "hyperfine 1.20.0" })),
}));

vi.mock("node:timers/promises", () => ({
	setTimeout: vi.fn(() => Promise.resolve()),
}));

vi.mock("./watchBackground.ts", () => ({
	watchBackground: () => (ownSeconds: number) => 1.5 - ownSeconds,
}));

describe(describeMachine, () => {
	it("describes the hardware, Node.js, hyperfine, and load when called", async () => {
		const lines = await describeMachine();

		expect(lines).toHaveLength(3);
		expect(lines[0]).toMatch(/\d+ cores, \d+ GiB, /);
		expect(lines[1]).toBe(`Node.js ${process.version}, hyperfine 1.20.0`);
		expect(lines[2]).toMatch(/^Load average of [\d., ]+ at the start$/);
	});
});

describe(countBusyCores, () => {
	it("returns the background cores when no benchmark ran meanwhile", async () => {
		expect(await countBusyCores()).toBe(1.5);
	});
});
