import type { Formatter } from "formatly";
import { describe, expect, it, vi } from "vitest";

import { createVFSLinterHost } from "@flint.fyi/core";

import { collectFormatterConfigs } from "./collectFormatterConfigs.ts";

const formatter: Formatter = {
	checker: vi.fn(),
	formatText: vi.fn(),
	name: "prettier",
	runner: vi.fn(),
	testers: {
		configFile: /^\.prettierrc$/,
		formatScript: /prettier/,
		script: /prettier/,
	},
};

describe(collectFormatterConfigs, () => {
	it("collects config files in directories from files up past the config root when they match the formatter or are shared", async () => {
		const host = createVFSLinterHost({
			caseSensitive: true,
			cwd: "/repos/root",
		});
		for (const filePath of [
			"/repos/.prettierrc",
			"/repos/root/.prettierrc",
			"/repos/root/README.md",
			"/repos/root/pnpm-lock.yaml",
			"/repos/root/packages/a/.editorconfig",
			"/repos/root/packages/a/src/index.ts",
			"/repos/root/packages/a/.ignore",
			"/repos/root/packages/a/package.yaml",
			"/repos/root/packages/b/.prettierrc",
		]) {
			host.vfsUpsertFile(filePath, "");
		}

		expect(
			await collectFormatterConfigs(host, "/repos/root", formatter, [
				"packages/a/src/index.ts",
				"/repos/root/README.md",
			]),
		).toEqual({
			"/repos/.prettierrc": expect.any(Number),
			"/repos/root/.prettierrc": expect.any(Number),
			"/repos/root/packages/a/.editorconfig": expect.any(Number),
			"/repos/root/packages/a/.ignore": expect.any(Number),
			"/repos/root/packages/a/package.yaml": expect.any(Number),
			"/repos/root/pnpm-lock.yaml": expect.any(Number),
		});
	});

	it("returns undefined when a config file's touch time can't be read", async () => {
		const host = createVFSLinterHost({ caseSensitive: true, cwd: "/root" });
		host.vfsUpsertFile("/root/.prettierrc", "");
		host.vfsUpsertFile("/root/index.ts", "");
		vi.spyOn(host, "getFileTouchTime").mockResolvedValue(undefined);

		expect(
			await collectFormatterConfigs(host, "/root", formatter, [
				"/root/index.ts",
			]),
		).toBeUndefined();
	});

	it("collects install state files when package managers wrote them to node_modules", async () => {
		const host = createVFSLinterHost({ caseSensitive: true, cwd: "/root" });
		for (const filePath of [
			"/root/index.ts",
			"/root/node_modules/.pnpm/lock.yaml",
			"/root/node_modules/prettier/package.json",
		]) {
			host.vfsUpsertFile(filePath, "");
		}

		expect(
			await collectFormatterConfigs(host, "/root", formatter, [
				"/root/index.ts",
			]),
		).toEqual({ "/root/node_modules/.pnpm/lock.yaml": expect.any(Number) });
	});

	it("collects only files that affect formatting when .config and .git directories have others", async () => {
		const host = createVFSLinterHost({ caseSensitive: true, cwd: "/root" });
		for (const filePath of [
			"/root/.config/dprint.json",
			"/root/.config/other.json",
			"/root/.git/config",
			"/root/.git/info/exclude",
			"/root/packages/a/.config/dprint.jsonc",
			"/root/packages/a/index.ts",
		]) {
			host.vfsUpsertFile(filePath, "");
		}

		expect(
			await collectFormatterConfigs(host, "/root", formatter, [
				"/root/packages/a/index.ts",
			]),
		).toEqual({
			"/root/.config/dprint.json": expect.any(Number),
			"/root/.git/info/exclude": expect.any(Number),
			"/root/packages/a/.config/dprint.jsonc": expect.any(Number),
		});
	});

	it("collects config files in other directories when a directory can't be listed", async () => {
		const host = createVFSLinterHost({ caseSensitive: true, cwd: "/home/me" });
		host.vfsUpsertFile("/home/me/.prettierrc", "");
		host.vfsUpsertFile("/home/me/index.ts", "");
		vi.spyOn(host, "readDirectory").mockImplementation((directory) =>
			directory === "/home"
				? Promise.reject(new Error("EACCES"))
				: Promise.resolve(host.readDirectorySync(directory)),
		);

		expect(
			await collectFormatterConfigs(host, "/home/me", formatter, [
				"/home/me/index.ts",
			]),
		).toEqual({ "/home/me/.prettierrc": expect.any(Number) });
	});

	it("collects config files in the config root when its casing differs from the files' on a case-insensitive file system", async () => {
		const host = createVFSLinterHost({
			caseSensitive: false,
			cwd: "C:/users/josh/repo",
		});
		host.vfsUpsertFile("C:/users/josh/repo/.prettierrc", "");
		host.vfsUpsertFile("C:/users/josh/repo/src/index.ts", "");

		expect(
			Object.keys(
				(await collectFormatterConfigs(host, "C:/Users/Josh/repo", formatter, [
					"src/index.ts",
				])) ?? {},
			),
		).toHaveLength(1);
	});

	it("collects config files in the config root and next to files when files are outside it", async () => {
		const host = createVFSLinterHost({ caseSensitive: true, cwd: "/root" });
		host.vfsUpsertFile("/root/.prettierrc", "");
		host.vfsUpsertFile("/other/.prettierrc", "");
		host.vfsUpsertFile("/other/index.ts", "");

		expect(
			await collectFormatterConfigs(host, "/root", formatter, [
				"/other/index.ts",
			]),
		).toEqual({
			"/other/.prettierrc": expect.any(Number),
			"/root/.prettierrc": expect.any(Number),
		});
	});
});
