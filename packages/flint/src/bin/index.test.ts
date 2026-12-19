import { afterEach, describe, expect, it, vi } from "vitest";

const { loadOrder, runCli } = vi.hoisted(() => ({
	loadOrder: [] as string[],
	runCli: vi.fn(() => Promise.resolve(0)),
}));

vi.mock("node:module", () => ({
	enableCompileCache: vi.fn(),
}));

vi.mock("@flint.fyi/ts-patch/install-patch-hooks", () => {
	loadOrder.push("@flint.fyi/ts-patch/install-patch-hooks");
	return {};
});

vi.mock("@flint.fyi/cli", () => {
	loadOrder.push("@flint.fyi/cli");
	return { runCli };
});

describe("flint bin", () => {
	afterEach(() => {
		process.exitCode = undefined;
	});

	it("registers the TypeScript patch hooks before loading the CLI", async () => {
		await import("./index.ts");

		expect(loadOrder).toEqual([
			"@flint.fyi/ts-patch/install-patch-hooks",
			"@flint.fyi/cli",
		]);
		expect(runCli).toHaveBeenCalledOnce();
	});
});
