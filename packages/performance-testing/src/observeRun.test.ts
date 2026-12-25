import os from "node:os";

import { describe, expect, it, vi } from "vitest";

import { observeRun, sumBytes } from "./observeRun.ts";

const allocate = (mebibytes: number) =>
	`const held = Buffer.alloc(${mebibytes} * 1024 ** 2, 1);`;

async function observeScript(source: string) {
	return await observeRun([process.execPath, "-e", source], {
		cwd: import.meta.dirname,
		environment: process.env,
	});
}

describe(observeRun, () => {
	it("captures output and the exit code when a command fails", async () => {
		const actual = await observeScript(
			'console.log("out"); console.error("error"); process.exitCode = 3;',
		);

		expect(actual).toMatchObject({
			exitCode: 3,
			stderr: "error\n",
			stdout: "out\n",
		});
	});

	it("only uses the given environment and directory when running", async () => {
		vi.stubEnv("NOT_GIVEN", "inherited");

		const actual = await observeRun(
			[
				process.execPath,
				"-p",
				"[process.env.GIVEN, process.env.NOT_GIVEN, process.cwd()].join()",
			],
			{ cwd: os.homedir(), environment: { GIVEN: "given" } },
		);

		expect(actual.stdout).toBe(`given,,${os.homedir()}\n`);
	});

	it("gives the duration in seconds when the command waits", async () => {
		const actual = await observeScript("setTimeout(() => {}, 300);");

		expect(actual.seconds).toBeGreaterThan(0.3);
		expect(actual.seconds).toBeLessThan(30);
		expect(actual.samples).toBeLessThan(actual.seconds * 500);
	});

	it.skipIf(process.platform === "win32")(
		"has no exit code when a signal ends the command",
		async () => {
			const actual = await observeScript(
				'process.kill(process.pid, "SIGKILL")',
			);

			expect(actual.exitCode).toBeUndefined();
		},
	);

	it("rejects when the command doesn't exist", async () => {
		await expect(
			observeRun(["./missing-command"], {
				cwd: import.meta.dirname,
				environment: {},
			}),
		).rejects.toThrow("ENOENT");
	});

	it.skipIf(process.platform === "win32")(
		"keeps the highest sample when memory is freed before exiting",
		async () => {
			const child = `${allocate(150)} setTimeout(() => held, 300);`;
			const actual = await observeScript(
				`require("node:child_process").spawnSync(process.execPath, ["-e", ${JSON.stringify(child)}]); setTimeout(() => {}, 300);`,
			);

			expect(actual.peak).toHaveLength(2);
		},
	);

	it.skipIf(process.platform === "win32")(
		"sums memory across processes when the command starts one",
		async () => {
			const child = `${allocate(150)} setTimeout(() => held, 700);`;
			const actual = await observeScript(
				`${allocate(100)} require("node:child_process").spawnSync(process.execPath, ["-e", ${JSON.stringify(child)}]); held.at(0);`,
			);

			expect(actual.childNames).toHaveLength(1);
			expect(actual.peak).toHaveLength(2);
			expect(actual.largestProcessBytes).toBeGreaterThan(150 * 1024 ** 2);
			expect(actual.largestProcessBytes).toBeLessThan(
				sumBytes(actual.peak ?? []),
			);
			expect(sumBytes(actual.peak ?? [])).toBeGreaterThan(250 * 1024 ** 2);
		},
	);
});
