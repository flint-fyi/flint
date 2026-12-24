import { describe, expect, it, vi } from "vitest";

import { createVFSLinterHost, type VFSLinterHost } from "@flint.fyi/core";

import { collectFormatterConfigs } from "./collectFormatterConfigs.ts";

async function collect(
	host: VFSLinterHost,
	...filePaths: string[]
): Promise<string[]> {
	const configs = await collectFormatterConfigs(
		host,
		"/repos/root",
		{
			checker: vi.fn(),
			formatText: vi.fn(),
			name: "prettier",
			runner: vi.fn(),
			testers: {
				configFile: /^\.prettierrc$/,
				formatScript: /prettier/,
				script: /prettier/,
			},
		},
		filePaths,
	);
	return Object.keys(configs).toSorted();
}

function createHost(...filePaths: string[]): VFSLinterHost {
	const host = createVFSLinterHost({ caseSensitive: true, cwd: "/repos/root" });
	for (const filePath of filePaths) {
		host.vfsUpsertFile(filePath, "");
	}
	return host;
}

describe(collectFormatterConfigs, () => {
	it("collects config files in directories from files up past the config root when they match the formatter or are shared", async () => {
		const configPaths = [
			"/repos/.prettierrc",
			"/repos/root/.prettierrc",
			"/repos/root/packages/a/.editorconfig",
			"/repos/root/packages/a/.ignore",
			"/repos/root/packages/a/package.yaml",
			"/repos/root/pnpm-lock.yaml",
		];
		const host = createHost(
			...configPaths,
			"/repos/root/README.md",
			"/repos/root/packages/a/src/index.ts",
			"/repos/root/packages/b/.prettierrc",
		);

		expect(
			await collect(host, "packages/a/src/index.ts", "/repos/root/README.md"),
		).toEqual(configPaths);
	});

	it("collects only files that affect formatting when .config, .git, and node_modules directories have others", async () => {
		const configPaths = [
			"/repos/root/.config/dprint.json",
			"/repos/root/.git/info/exclude",
			"/repos/root/node_modules/.pnpm/lock.yaml",
			"/repos/root/node_modules/prettier/package.json",
			"/repos/root/packages/a/.config/dprint.jsonc",
		];
		const host = createHost(
			...configPaths,
			"/repos/root/.config/other.json",
			"/repos/root/.git/config",
			"/repos/root/node_modules/other/package.json",
		);

		expect(await collect(host, "packages/a/index.ts")).toEqual(configPaths);
	});

	it("collects config files in other directories when a directory can't be listed", async () => {
		const host = createHost("/repos/root/.prettierrc");
		vi.spyOn(host, "readDirectory").mockImplementation((directory) =>
			directory === "/repos"
				? Promise.reject(new Error("EACCES"))
				: Promise.resolve(host.readDirectorySync(directory)),
		);

		expect(await collect(host, "index.ts")).toEqual([
			"/repos/root/.prettierrc",
		]);
	});

	it("collects other config files when a config file's touch time can't be read", async () => {
		const host = createHost(
			"/repos/root/.editorconfig",
			"/repos/root/.prettierrc",
		);
		vi.spyOn(host, "getFileTouchTime").mockImplementation((filePath) =>
			filePath.endsWith(".editorconfig")
				? Promise.reject(new Error("EACCES"))
				: Promise.resolve(host.getFileTouchTimeSync(filePath)),
		);

		expect(await collect(host, "index.ts")).toEqual([
			"/repos/root/.prettierrc",
		]);
	});

	it("collects config files in the config root and next to files when files are outside it", async () => {
		const configPaths = ["/other/.prettierrc", "/repos/root/.prettierrc"];

		expect(
			await collect(createHost(...configPaths), "/other/index.ts"),
		).toEqual(configPaths);
	});
});
