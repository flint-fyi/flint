import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";

import { afterAll, describe, expect, it, vi } from "vitest";

import {
	readManifest,
	readVersions,
	writeManifest,
	type Manifest,
} from "./manifest.ts";

const testCasesPath = await vi.hoisted(async () => {
	const { mkdtemp } = await import("node:fs/promises");
	const { tmpdir } = await import("node:os");
	const { default: path } = await import("node:path");
	return await mkdtemp(path.join(tmpdir(), "flint-cases-"));
});

vi.mock("./testCases.ts", () => ({ testCasesPath }));

describe(readVersions, () => {
	it("lists linters and type checkers when other packages are installed too", async () => {
		const workspace = await fs.mkdtemp(
			path.join(os.tmpdir(), "flint-workspace-"),
		);

		try {
			for (const directory of [
				"@typescript+typescript6@6.0.2",
				"eslint@10.17.0_jiti@2.0.0",
				"eslint-scope@9.0.0",
				"oxlint-tsgolint@7.0.2009",
				"oxlint@1.98.0_oxlint-tsgolint@7.0.2009",
				"tsrs@7.1.0",
				"typescript-eslint@8.76.0_eslint@10.17.0",
				"typescript@6.0.3",
				"typescript@7.1.2",
			]) {
				await fs.mkdir(path.join(workspace, "node_modules/.pnpm", directory), {
					recursive: true,
				});
			}

			expect(await readVersions(workspace)).toEqual([
				"@typescript/typescript6@6.0.2",
				"eslint@10.17.0",
				"oxlint-tsgolint@7.0.2009",
				"oxlint@1.98.0",
				"tsrs@7.1.0",
				"typescript-eslint@8.76.0",
				"typescript@6.0.3",
				"typescript@7.1.2",
			]);
		} finally {
			await fs.rm(workspace, { force: true, recursive: true });
		}
	});
});

describe(readManifest, () => {
	afterAll(async () => {
		await fs.rm(testCasesPath, { force: true, recursive: true });
	});

	it("asks for the generate script when no manifest was written", async () => {
		await fs.rm(path.join(testCasesPath, "manifest.json"), { force: true });

		await expect(readManifest()).rejects.toThrow(
			"Run the generate script before measuring.",
		);
	});

	it("returns the manifest when one was written", async () => {
		const manifest: Manifest = {
			checkouts: [
				{
					artifacts: { flint: "flint.tgz" },
					branch: "main",
					commit: "abc123",
					name: "main",
					packed: 1,
					path: "/checkouts/main",
					scenarios: ["typescript"],
					stale: [],
					uncommittedChanges: false,
				},
			],
			files: [100],
			rules: ["ts/anyArguments"],
			versions: { flint: ["typescript@7.1.2"] },
		};

		await writeManifest(manifest);

		expect(await readManifest()).toEqual(manifest);
	});
});
