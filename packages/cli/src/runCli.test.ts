import { afterEach, describe, expect, it, vi } from "vitest";

import { startServer } from "@flint.fyi/lsp";

import { runCli } from "./runCli.ts";

vi.mock("@flint.fyi/lsp", () => ({
	startServer: vi.fn(),
}));

describe(runCli, () => {
	afterEach(() => {
		vi.mocked(startServer).mockReset();
	});

	it("starts the language server with --lsp", async () => {
		const exitCode = await runCli(["--lsp"], "0.0.0");

		expect(exitCode).toBe(0);
		expect(startServer).toHaveBeenCalledExactlyOnceWith();
	});
});
