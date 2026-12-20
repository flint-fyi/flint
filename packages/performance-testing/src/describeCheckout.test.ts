import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";

import { execa } from "execa";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import {
	describeCheckout,
	type CheckoutDescription,
} from "./describeCheckout.ts";

async function setModified(filePath: string, seconds: number): Promise<void> {
	await fs.utimes(filePath, seconds, seconds);
}

describe(describeCheckout, () => {
	let directory: string;

	beforeEach(async () => {
		directory = await fs.mkdtemp(path.join(os.tmpdir(), "flint-checkout-"));
		const core = path.join(directory, "packages/core");
		await fs.mkdir(path.join(core, "dist"), { recursive: true });
		await fs.mkdir(path.join(core, "src/nested"), { recursive: true });
		await fs.writeFile(path.join(directory, "core.tgz"), "");
		await fs.writeFile(path.join(directory, ".gitignore"), "dist\n*.tgz\n");
		await fs.writeFile(path.join(core, "package.json"), "{}");
		await fs.writeFile(path.join(core, "src/nested/index.ts"), "");
		await fs.writeFile(path.join(core, "src/nested/index.test.ts"), "");

		for (const commandArguments of [
			["init", "--initial-branch=example"],
			["add", "packages", ".gitignore"],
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

		await setModified(path.join(core, "package.json"), 1000);
		await setModified(path.join(core, "src/nested/index.ts"), 1000);
		await setModified(path.join(core, "src/nested/index.test.ts"), 5000);
		await setModified(path.join(core, "dist"), 2000);
		await setModified(path.join(directory, "core.tgz"), 3000);
	});

	afterEach(async () => {
		await fs.rm(directory, { force: true, recursive: true });
	});

	async function describeExample(): Promise<CheckoutDescription> {
		return await describeCheckout(
			{ name: "flint@example", path: directory },
			new Map([["@flint.fyi/core", path.join(directory, "core.tgz")]]),
		);
	}

	it("describes the commit when packed after it", async () => {
		const { stdout } = await execa("git", ["rev-parse", "HEAD"], {
			cwd: directory,
		});

		expect(await describeExample()).toEqual({
			branch: "example",
			commit: stdout,
			name: "flint@example",
			stalePackages: [],
			uncommittedChanges: false,
		});
	});

	it.each([
		["packed", 4000],
		["built but before it was packed", 2500],
	])(
		"lists a package when its source changed after it was %s",
		async (_, time) => {
			await setModified(
				path.join(directory, "packages/core/src/nested/index.ts"),
				time,
			);

			expect((await describeExample()).stalePackages).toEqual([
				"@flint.fyi/core",
			]);
		},
	);

	it("notices uncommitted changes when a new file isn't tracked", async () => {
		const added = path.join(directory, "packages/core/src/added.ts");
		await fs.writeFile(added, "");

		expect(await describeExample()).toMatchObject({
			uncommittedChanges: true,
		});
	});
});
