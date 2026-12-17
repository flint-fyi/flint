import { afterEach, describe, expect, it, vi } from "vitest";

import { startServer } from "@flint.fyi/lsp";

import { runCli } from "./runCli.ts";

vi.mock("@flint.fyi/core", () => ({
	createEphemeralLinterHost: vi.fn(),
	findConfigFileName: vi.fn(),
}));

vi.mock("@flint.fyi/core/node", () => ({
	createDiskBackedLinterHost: vi.fn(() => ({
		getCurrentDirectory: () => "/project",
	})),
}));

vi.mock("@flint.fyi/ts-patch/install-patch", () => ({}));

vi.mock("@flint.fyi/lsp", () => ({
	startServer: vi.fn(),
}));

describe(runCli, () => {
	afterEach(() => {
		vi.mocked(startServer).mockReset();
		vi.restoreAllMocks();
	});

	it("starts the language server with the lsp command", async () => {
		const exitCode = await runCli(["lsp"], "0.0.0");

		expect(exitCode).toBe(0);
		expect(startServer).toHaveBeenCalledExactlyOnceWith();
	});

	it("does not start the language server without the lsp command", async () => {
		vi.spyOn(console, "error").mockReturnValue();

		const exitCode = await runCli([], "0.0.0");

		expect(exitCode).toBe(2);
		expect(startServer).not.toHaveBeenCalled();
	});

	it("lists the lsp command in --help", async () => {
		const log = vi.spyOn(console, "log").mockReturnValue();

		const exitCode = await runCli(["--help"], "0.0.0");

		expect(exitCode).toBe(0);
		expect(log).toHaveBeenCalledWith("  lsp");
	});
});
