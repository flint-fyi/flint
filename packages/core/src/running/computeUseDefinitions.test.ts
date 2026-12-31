import fs from "node:fs";
import path from "node:path";

import { repositoryExecSync } from "@altano/repository-tools/repositoryCommand.js";
import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { normalizePath } from "@flint.fyi/utils";

import { createDiskBackedLinterHost } from "../host/createDiskBackedLinterHost.ts";
import { createVFSLinterHost } from "../host/createVFSLinterHost.ts";
import type { ProcessedConfigDefinition } from "../types/configs.ts";
import { computeUseDefinitions } from "./computeUseDefinitions.ts";

const INTEGRATION_DIR_NAME = ".flint-compute-use-definitions-integration-tests";

function findUpNodeModules(startDir: string): string {
	let current = startDir;
	while (true) {
		const candidate = path.join(current, "node_modules");
		if (fs.existsSync(candidate)) {
			return candidate;
		}
		const parent = path.dirname(current);
		if (parent === current) {
			throw new Error("Could not find node_modules directory.");
		}
		current = parent;
	}
}

describe("computeUseDefinitions", () => {
	const integrationRoot = path.join(
		findUpNodeModules(import.meta.dirname),
		INTEGRATION_DIR_NAME,
	);

	beforeEach(() => {
		fs.rmSync(integrationRoot, { force: true, recursive: true });
		fs.mkdirSync(integrationRoot, { recursive: true });
	});

	afterAll(() => {
		fs.rmSync(integrationRoot, { force: true, recursive: true });
	});

	function buildConfig(
		use: ProcessedConfigDefinition["use"],
	): ProcessedConfigDefinition {
		return {
			filePath: normalizePath(path.join(integrationRoot, "flint.config.ts")),
			use,
		};
	}

	it("returns absolute normalized file paths under cwd", async () => {
		fs.mkdirSync(path.join(integrationRoot, "src"), { recursive: true });
		fs.writeFileSync(path.join(integrationRoot, "src", "index.ts"), "");

		const host = createDiskBackedLinterHost(integrationRoot);
		const result = await computeUseDefinitions(
			host,
			buildConfig([{ files: ["**/*.ts"], rules: [] }]),
		);

		const expected = normalizePath(
			path.join(integrationRoot, "src", "index.ts"),
		);
		expect(result.allFilePaths).toEqual(new Set([expected]));
		expect(result.useDefinitions[0]?.found).toEqual(new Set([expected]));
	});

	it("excludes files under commonly-ignored directories", async () => {
		fs.mkdirSync(path.join(integrationRoot, "node_modules", "pkg"), {
			recursive: true,
		});
		fs.writeFileSync(
			path.join(integrationRoot, "node_modules", "pkg", "index.ts"),
			"",
		);
		fs.writeFileSync(path.join(integrationRoot, "keep.ts"), "");

		const host = createDiskBackedLinterHost(integrationRoot);
		const result = await computeUseDefinitions(
			host,
			buildConfig([{ files: ["**/*.ts"], rules: [] }]),
		);

		const expected = normalizePath(path.join(integrationRoot, "keep.ts"));
		const ignored = normalizePath(
			path.join(integrationRoot, "node_modules", "pkg", "index.ts"),
		);
		expect(result.allFilePaths).toEqual(new Set([expected]));
		expect(result.allFilePaths).not.toContain(ignored);
	});

	it("excludes gitignored files", async () => {
		fs.writeFileSync(path.join(integrationRoot, ".gitignore"), "dist\n");
		fs.mkdirSync(path.join(integrationRoot, "dist"), { recursive: true });
		fs.mkdirSync(path.join(integrationRoot, "src"), { recursive: true });
		fs.writeFileSync(path.join(integrationRoot, "dist", "bundle.js"), "");
		fs.writeFileSync(path.join(integrationRoot, "src", "index.ts"), "");

		const host = createDiskBackedLinterHost(integrationRoot);
		const result = await computeUseDefinitions(
			host,
			buildConfig([{ files: ["**/*"], rules: [] }]),
		);

		const kept = normalizePath(path.join(integrationRoot, "src", "index.ts"));
		const ignored = normalizePath(
			path.join(integrationRoot, "dist", "bundle.js"),
		);
		expect(result.allFilePaths).toContain(kept);
		expect(result.allFilePaths).not.toContain(ignored);
		expect([...result.allFilePaths].some((p) => p.includes("/dist/"))).toBe(
			false,
		);
	});

	it("applies info/exclude at ordinary, linked, and symlinked worktree roots", async () => {
		const repository = path.join(integrationRoot, "repo");
		const worktree = path.join(integrationRoot, "linked");
		const symlink = path.join(integrationRoot, "symlink");
		repositoryExecSync(integrationRoot, "git", ["init", "--quiet", repository]);
		repositoryExecSync(repository, "git", [
			"worktree",
			"add",
			"--orphan",
			worktree,
		]);
		fs.symlinkSync(repository, symlink, "junction");
		fs.mkdirSync(path.join(repository, ".git/info"), { recursive: true });
		fs.writeFileSync(path.join(repository, ".git/info/exclude"), "/local.ts");

		for (const cwd of [repository, worktree, symlink]) {
			const host = createDiskBackedLinterHost(cwd);
			host.writeFileSync(path.join(cwd, "local.ts"), "");
			host.writeFileSync(path.join(cwd, "src/local.ts"), "");

			const result = await computeUseDefinitions(
				host,
				buildConfig([{ files: ["**/*.ts"], rules: [] }]),
			);

			expect(result.allFilePaths).toEqual(
				new Set([normalizePath(path.join(cwd, "src/local.ts"))]),
			);
		}
	});

	it("does not inherit info/exclude or .gitignore from above the working directory", async () => {
		repositoryExecSync(integrationRoot, "git", ["init", "--quiet"]);
		const baseHost = createDiskBackedLinterHost(integrationRoot);
		baseHost.writeFileSync(
			path.join(integrationRoot, ".git/info/exclude"),
			"local.ts",
		);
		baseHost.writeFileSync(
			path.join(integrationRoot, ".gitignore"),
			"parent.ts",
		);
		const cwd = path.join(integrationRoot, "src");
		baseHost.writeFileSync(path.join(cwd, ".gitignore"), "ignored.ts");
		const host = createVFSLinterHost({ baseHost, cwd });
		for (const file of ["local.ts", "parent.ts", "ignored.ts"]) {
			host.vfsUpsertFile(path.join(cwd, file), "");
		}

		const result = await computeUseDefinitions(
			host,
			buildConfig([{ files: ["**/*.ts"], rules: [] }]),
		);

		expect(result.allFilePaths).toEqual(
			new Set([
				normalizePath(path.join(cwd, "local.ts")),
				normalizePath(path.join(cwd, "parent.ts")),
			]),
		);
	});

	it("preserves nested ignores across overlapping uses and refreshes between runs", async () => {
		const host = createVFSLinterHost({ caseSensitive: true, cwd: "/root" });
		host.vfsUpsertFile("/root/.gitignore", "*.ts\nblocked/\n");
		host.vfsUpsertFile("/root/src/.gitignore", "!*.ts\n");
		host.vfsUpsertFile("/root/blocked/.gitignore", "!*.ts\n");
		for (const filePath of [
			"/root/src/first.ts",
			"/root/src/nested/second.ts",
			"/root/blocked/third.ts",
			"/root/other/fourth.ts",
		]) {
			host.vfsUpsertFile(filePath, "");
		}
		const config = {
			filePath: "/root/flint.config.ts",
			use: [
				{ files: ["**/*.ts"], rules: [] },
				{ files: ["src/**/*.ts", "blocked/**/*.ts"], rules: [] },
			],
		};
		const expected = new Set([
			"/root/src/first.ts",
			"/root/src/nested/second.ts",
		]);

		const initial = await computeUseDefinitions(host, config);
		expect(initial.allFilePaths).toEqual(expected);
		expect(initial.useDefinitions.map(({ found }) => found)).toEqual([
			expected,
			expected,
		]);

		host.vfsUpsertFile("/root/.gitignore", "");
		const refreshed = await computeUseDefinitions(host, config);
		expect(refreshed.allFilePaths).toEqual(
			new Set([...expected, "/root/blocked/third.ts", "/root/other/fourth.ts"]),
		);
		expect(refreshed.useDefinitions[1]?.found).toEqual(
			new Set([...expected, "/root/blocked/third.ts"]),
		);
	});
});
