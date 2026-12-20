import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";

import { execa } from "execa";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { describeCheckout } from "./describeCheckout.ts";

describe(describeCheckout, () => {
	let artifact: string;
	let directory: string;

	beforeEach(async () => {
		directory = await fs.mkdtemp(path.join(os.tmpdir(), "flint-checkout-"));
		artifact = path.join(directory, "flint.tgz");
		await fs.writeFile(path.join(directory, "source.ts"), "");
		await fs.writeFile(artifact, "");

		for (const commandArguments of [
			["init", "--initial-branch=example"],
			["add", "source.ts"],
			[
				"-c",
				"user.name=Test",
				"-c",
				"user.email=test@example.com",
				"commit",
				"--no-gpg-sign",
				"--no-verify",
				"--message=test",
			],
		]) {
			await execa("git", commandArguments, { cwd: directory });
		}
	});

	afterEach(async () => {
		await fs.rm(directory, { force: true, recursive: true });
	});

	async function describeAfterPacking(secondsAfterCommit: number) {
		const time = Date.now() / 1000 + secondsAfterCommit;
		await fs.utimes(artifact, time, time);
		return await describeCheckout({ name: "flint@example", path: directory }, [
			artifact,
		]);
	}

	it("describes the commit when packed after it", async () => {
		const { stdout } = await execa("git", ["rev-parse", "HEAD"], {
			cwd: directory,
		});

		expect(await describeAfterPacking(60)).toEqual({
			branch: "example",
			commit: stdout,
			movedSincePacking: false,
			name: "flint@example",
			uncommittedChanges: false,
		});
	});

	it("notices the move when packed before the commit", async () => {
		expect(await describeAfterPacking(-60)).toMatchObject({
			movedSincePacking: true,
		});
	});

	it("notices uncommitted changes when a tracked file was edited", async () => {
		await fs.writeFile(path.join(directory, "source.ts"), "edited");

		expect(await describeAfterPacking(60)).toMatchObject({
			uncommittedChanges: true,
		});
	});
});
