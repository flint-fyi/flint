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
	it("collects config files in directories from files up to the config root when they match the formatter or are shared", async () => {
		const host = createVFSLinterHost({ caseSensitive: true, cwd: "/root" });
		for (const filePath of [
			"/.prettierrc",
			"/root/.prettierrc",
			"/root/README.md",
			"/root/pnpm-lock.yaml",
			"/root/packages/a/.editorconfig",
			"/root/packages/a/src/index.ts",
			"/root/packages/b/.prettierrc",
		]) {
			host.vfsUpsertFile(filePath, "");
		}

		expect(
			await collectFormatterConfigs(host, "/root", formatter, [
				"packages/a/src/index.ts",
				"/root/README.md",
			]),
		).toEqual({
			"/root/.prettierrc": expect.any(Number),
			"/root/packages/a/.editorconfig": expect.any(Number),
			"/root/pnpm-lock.yaml": expect.any(Number),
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

	it("returns undefined when a directory can't be read", async () => {
		const host = createVFSLinterHost({ caseSensitive: true, cwd: "/root" });
		vi.spyOn(host, "readDirectory").mockRejectedValue(new Error("ENOENT"));

		expect(
			await collectFormatterConfigs(host, "/root", formatter, [
				"/root/index.ts",
			]),
		).toBeUndefined();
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

	it("collects config files in the config root when no files are within it", async () => {
		const host = createVFSLinterHost({ caseSensitive: true, cwd: "/root" });
		host.vfsUpsertFile("/root/.prettierrc", "");
		host.vfsUpsertFile("/other/index.ts", "");

		expect(
			await collectFormatterConfigs(host, "/root", formatter, [
				"/other/index.ts",
			]),
		).toEqual({ "/root/.prettierrc": expect.any(Number) });
	});
});
