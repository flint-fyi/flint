import { describe, expect, it } from "vitest";

import { createVFSLinterHost, type VFSLinterHost } from "@flint.fyi/core";

import { groupTypeScriptFilePaths } from "./groupTypeScriptFilePaths.ts";

describe(groupTypeScriptFilePaths, () => {
	it("groups files by config with referenced configs first", () => {
		const host = createVFSLinterHost({ caseSensitive: true, cwd: "/repo" });
		upsertJson(host, "/repo/packages/example/tsconfig.json", {
			files: [],
			references: [
				{ path: "./tsconfig.src.json" },
				{ path: "./tsconfig.test.json" },
			],
		});
		upsertJson(host, "/repo/packages/example/tsconfig.src.json", {
			files: ["src/index.ts"],
		});
		upsertJson(host, "/repo/packages/example/tsconfig.test.json", {
			files: ["src/index.test.ts", "src/other.test.ts"],
			references: [{ path: "./tsconfig.src.json" }],
		});
		host.vfsUpsertFile("/repo/packages/example/src/index.ts", "");
		host.vfsUpsertFile("/repo/packages/example/src/index.test.ts", "");
		host.vfsUpsertFile("/repo/packages/example/src/other.test.ts", "");
		host.vfsUpsertFile("/repo/script.ts", "");

		const groups = groupTypeScriptFilePaths(
			[
				"/repo/script.ts",
				"/repo/packages/example/src/other.test.ts",
				"/repo/packages/example/src/index.test.ts",
				"/repo/packages/example/src/index.ts",
			],
			host,
		);

		expect(groups).toEqual([
			["/repo/packages/example/src/index.ts"],
			[
				"/repo/packages/example/src/index.test.ts",
				"/repo/packages/example/src/other.test.ts",
			],
			["/repo/script.ts"],
		]);
	});
});

function upsertJson(host: VFSLinterHost, filePath: string, contents: object) {
	host.vfsUpsertFile(filePath, JSON.stringify(contents));
}
