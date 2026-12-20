import { execa } from "execa";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { runInHyperfine } from "./runInHyperfine.ts";

vi.mock("execa", () => ({ execa: vi.fn() }));
vi.mock("./parseHyperfine.ts", () => ({
	parseHyperfine: (stdout: string) => stdout,
}));

const options = {
	cwd: "/cases",
	environment: {},
	exitCode: 0,
	prepare: undefined,
	runs: 3,
};

describe(runInHyperfine, () => {
	beforeEach(() => {
		vi.mocked(execa).mockResolvedValue({ stdout: "" } as never);
	});

	function getArguments() {
		return vi.mocked(execa).mock.lastCall?.[1] as unknown as string[];
	}

	it("quotes paths with spaces and ignores no failures when the linter is clean", async () => {
		await runInHyperfine(["/with space/node", "cli.mjs"], options);

		expect(getArguments()[0]).toBe('"/with space/node" "cli.mjs"');
		expect(getArguments().join(" ")).not.toContain("--ignore-failure");
	});

	it("only ignores the expected exit code when the linter has reports", async () => {
		await runInHyperfine(["node"], { ...options, exitCode: 1 });

		expect(getArguments()).toContain("--ignore-failure=1");
	});

	it("runs the preparation command when there is one", async () => {
		await runInHyperfine(["node"], { ...options, prepare: "rm -rf cache" });

		expect(getArguments().slice(-2)).toEqual(["--prepare", "rm -rf cache"]);
	});
});
