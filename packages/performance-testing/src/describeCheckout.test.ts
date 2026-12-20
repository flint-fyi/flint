import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";

import { execa } from "execa";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
	describeCheckout,
	findStaleness,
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
		await fs.writeFile(path.join(directory, "pnpm-workspace.yaml"), "");
		await fs.writeFile(path.join(core, "dist/index.mjs"), "");
		await fs.writeFile(path.join(core, "package.json"), "{}");
		await fs.writeFile(path.join(core, "src/nested/index.ts"), "");
		await fs.writeFile(path.join(core, "src/nested/index.test.ts"), "");

		for (const commandArguments of [
			["init", "--initial-branch=example"],
			["add", "."],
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
		await setModified(path.join(directory, "pnpm-workspace.yaml"), 1000);
		await setModified(path.join(core, "src/nested/index.ts"), 1000);
		await setModified(path.join(core, "src/nested/index.test.ts"), 5000);
		await setModified(path.join(core, "dist/index.mjs"), 2000);
		// Building again overwrites files, which leaves the directory's time alone.
		await setModified(path.join(core, "dist"), 500);
		await setModified(path.join(directory, "core.tgz"), 3000);
	});

	afterEach(async () => {
		vi.restoreAllMocks();
		await fs.rm(directory, { force: true, recursive: true });
	});

	async function describeExample(): Promise<CheckoutDescription> {
		return await describeCheckout(
			{ name: "flint@example", path: directory },
			new Map([["@flint.fyi/core", path.join(directory, "core.tgz")]]),
		);
	}

	async function findExampleStaleness(
		overrides?: Partial<CheckoutDescription>,
	): Promise<string[]> {
		return await findStaleness({
			...(await describeExample()),
			artifacts: { "@flint.fyi/core": path.join(directory, "core.tgz") },
			path: directory,
			...overrides,
		});
	}

	it("describes the commit when packed after it", async () => {
		const { stdout } = await execa("git", ["rev-parse", "HEAD"], {
			cwd: directory,
		});

		expect(await describeExample()).toEqual({
			branch: "example",
			commit: stdout,
			name: "flint@example",
			packed: 3_000_000,
			stale: [],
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

			expect((await describeExample()).stale).toEqual(["@flint.fyi/core"]);
		},
	);

	it("lists a package when it was built again but not packed again", async () => {
		const core = path.join(directory, "packages/core");
		await setModified(path.join(core, "src/nested/index.ts"), 4000);
		await setModified(path.join(core, "dist/index.mjs"), 5000);

		expect((await describeExample()).stale).toEqual(["@flint.fyi/core"]);
	});

	it("lists a package when its package file changed after packing", async () => {
		await setModified(path.join(directory, "packages/core/package.json"), 4000);

		expect((await describeExample()).stale).toEqual(["@flint.fyi/core"]);
	});

	const hostPlatform =
		process.platform === "linux"
			? `linux-${process.arch}-gnu`
			: `${process.platform}-${process.arch}`;
	const otherPlatform =
		process.platform === "win32" ? "darwin-arm64" : "win32-x64";

	it.each([
		["wasn't built for another platform", otherPlatform, undefined, 1000],
		["wasn't built for this platform", hostPlatform, undefined, 1000],
		["was copied in after packing", hostPlatform, 4000, 1000],
		["was built before its source changed", hostPlatform, 2000, 2500],
		["is up to date", hostPlatform, 2000, 1000],
	])(
		"checks a platform package's addon when it %s",
		async (state, platform, built, changed) => {
			const typescriptLanguage = path.join(
				directory,
				"packages/typescript-language",
			);
			const platformPackage = path.join(typescriptLanguage, "npm", platform);
			const source = path.join(typescriptLanguage, "tsrs-binding/src/lib.rs");
			await fs.mkdir(path.dirname(source), { recursive: true });
			await fs.mkdir(platformPackage, { recursive: true });
			await fs.writeFile(source, "");
			await setModified(source, changed);
			if (built) {
				await fs.writeFile(path.join(platformPackage, "tsrs.node"), "");
				await setModified(path.join(platformPackage, "tsrs.node"), built);
			}

			const { stale } = await describeCheckout(
				{ name: "flint@example", path: directory },
				new Map([
					[
						`@flint.fyi/tsrs-binding-${platform}`,
						path.join(directory, "core.tgz"),
					],
				]),
			);

			expect(stale).toEqual(
				state === "is up to date" || state.includes("another")
					? []
					: [`@flint.fyi/tsrs-binding-${platform}`],
			);
		},
	);

	it("doesn't list this Linux's other C library's package when one of them has its addon", async () => {
		const npm = path.join(directory, "packages/typescript-language/npm");
		await fs.mkdir(path.join(npm, "linux-x64-gnu"), { recursive: true });
		await fs.mkdir(path.join(npm, "linux-x64-musl"), { recursive: true });
		await fs.writeFile(path.join(npm, "linux-x64-musl/tsrs.node"), "");
		await setModified(path.join(npm, "linux-x64-musl/tsrs.node"), 2000);
		vi.spyOn(process, "platform", "get").mockReturnValue("linux");
		vi.spyOn(process, "arch", "get").mockReturnValue("x64");

		const { stale } = await describeCheckout(
			{ name: "flint@example", path: directory },
			new Map([
				[
					"@flint.fyi/tsrs-binding-linux-x64-gnu",
					path.join(directory, "core.tgz"),
				],
			]),
		);

		expect(stale).toEqual([]);
	});

	it("ignores uncommitted changes when they're in a package that isn't measured", async () => {
		await fs.mkdir(path.join(directory, "packages/site"));
		await fs.writeFile(path.join(directory, "packages/site/added.ts"), "");

		expect(await describeExample()).toMatchObject({
			uncommittedChanges: false,
		});
	});

	it("lists the workspace file when its catalog changed after packing", async () => {
		await setModified(path.join(directory, "pnpm-workspace.yaml"), 4000);

		expect((await describeExample()).stale).toEqual(["pnpm-workspace.yaml"]);
	});

	it("finds no staleness when nothing changed since generating", async () => {
		expect(await findExampleStaleness()).toEqual([]);
	});

	it("warns when a checkout was built and packed again since generating", async () => {
		expect(await findExampleStaleness({ packed: 2_000_000 })).toEqual([
			"flint@example changed after its cases were generated, and those changes weren't measured.",
		]);
	});

	it("warns when source was edited since generating", async () => {
		const generated = await describeExample();
		await setModified(
			path.join(directory, "packages/core/src/nested/index.ts"),
			4000,
		);

		expect(await findExampleStaleness(generated)).toEqual([
			"flint@example changed after its cases were generated, and those changes weren't measured.",
		]);
	});

	it("warns when the packages were already stale when generating", async () => {
		expect(
			(await findExampleStaleness({ stale: ["@flint.fyi/core"] }))[0],
		).toBe(
			"flint@example was built or packed before the latest changes to @flint.fyi/core, so its packages may not match the commit listed below.",
		);
	});

	it("notices uncommitted changes when a new file isn't tracked", async () => {
		const added = path.join(directory, "packages/core/src/added.ts");
		await fs.writeFile(added, "");

		expect(await describeExample()).toMatchObject({
			uncommittedChanges: true,
		});
	});
});
