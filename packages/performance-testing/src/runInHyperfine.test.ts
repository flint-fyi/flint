import fs from "node:fs/promises";

import { execa } from "execa";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { runInHyperfine } from "./runInHyperfine.ts";

vi.mock("execa", () => ({ execa: vi.fn() }));
vi.mock("./parseHyperfine.ts", () => ({ parseHyperfine: () => ({}) }));

const context = { cwd: "/cases", environment: { GIVEN: "given" } };

describe(runInHyperfine, () => {
	beforeEach(() => {
		vi.mocked(execa).mockImplementation((async (
			_: string,
			commandArguments: string[],
		) => {
			await fs.writeFile(
				commandArguments[commandArguments.indexOf("--output") + 1] ?? "",
				"No linting issues found.",
			);
			return { stdout: "" };
		}) as never);
	});

	function getArguments(): string[] {
		return vi.mocked(execa).mock.lastCall?.[1] as unknown as string[];
	}

	it("times one run without a shell when a path has spaces", async () => {
		await runInHyperfine(["/with space/node", "cli.mjs"], context);

		expect(getArguments()[0]).toBe('"/with space/node" "cli.mjs"');
		expect(getArguments()).toContain("--shell=none");
		expect(getArguments().join(" ")).toContain("memory_peak_resident:MiB");
		expect(getArguments().join(" ")).toContain("--runs 1");
		expect(getArguments()).toContain("--ignore-failure");
	});

	it("only uses the given environment and directory when running", async () => {
		await runInHyperfine(["node"], context);

		expect(execa).toHaveBeenLastCalledWith("hyperfine", expect.anything(), {
			cwd: "/cases",
			env: { GIVEN: "given" },
			extendEnv: false,
		});
	});

	it("gives what the command printed when it finishes", async () => {
		const actual = await runInHyperfine(["node"], context);

		expect(actual.stdout).toBe("No linting issues found.");
	});
});
