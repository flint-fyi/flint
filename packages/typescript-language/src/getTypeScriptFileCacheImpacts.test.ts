import { describe, expect, it, vi } from "vitest";

import { createVFSLinterHost, type FileAboutData } from "@flint.fyi/core";

import { registerTypeScriptContentMapper } from "./contentMappers.ts";
import { getTypeScriptFileCacheImpacts } from "./getTypeScriptFileCacheImpacts.ts";
import type { TypeScriptFileServices } from "./types/services.ts";

vi.mock("./collectReferencedFilePaths.ts", () => ({
	collectReferencedFilePaths: (): string[] => [],
}));

vi.mock("./utils/containsGlobalDeclarations.ts", () => ({
	containsGlobalDeclarations: (): boolean => false,
}));

function createFile(
	filePathAbsolute: string,
	configFileName?: string,
): [FileAboutData, TypeScriptFileServices] {
	return [
		{ filePath: filePathAbsolute, filePathAbsolute, sourceText: "" },
		{ project: { configFileName } } as never,
	];
}

describe(getTypeScriptFileCacheImpacts, () => {
	it("depends on the mapper config nearest the project config when a mapper names config files", () => {
		const host = createVFSLinterHost({ caseSensitive: true, cwd: "/repo" });
		host.vfsUpsertFile("/repo/svelte.config.js", "export default {};");
		host.vfsUpsertFile(
			"/repo/src/nested/svelte.config.js",
			"export default {};",
		);
		host.vfsUpsertFile("/repo/src/nested/Component.svelte", "");
		using unregister = {
			[Symbol.dispose]: registerTypeScriptContentMapper({
				configFileNames: ["svelte.config.js"],
				extensions: [".svelte"],
				packageName: "svelte-mapper",
			}),
		};

		expect(
			getTypeScriptFileCacheImpacts(
				...createFile(
					"/repo/src/nested/Component.svelte",
					"/repo/tsconfig.flint-overlay.json",
				),
				host,
			).dependencies,
		).toEqual(["tsconfig.json", "/repo/svelte.config.js"]);
	});

	it("depends on the mapper config nearest the file when it has no project config", () => {
		const host = createVFSLinterHost({ caseSensitive: true, cwd: "/repo" });
		host.vfsUpsertFile("/repo/svelte.config.js", "export default {};");
		host.vfsUpsertFile("/repo/src/Component.svelte", "");
		using unregister = {
			[Symbol.dispose]: registerTypeScriptContentMapper({
				configFileNames: ["svelte.config.js"],
				extensions: [".svelte"],
				packageName: "svelte-mapper",
			}),
		};

		expect(
			getTypeScriptFileCacheImpacts(
				...createFile("/repo/src/Component.svelte"),
				host,
			).dependencies,
		).toEqual(["tsconfig.json", "/repo/svelte.config.js"]);
	});

	it("does not depend on a mapper config when none exists", () => {
		const host = createVFSLinterHost({ caseSensitive: true, cwd: "/repo" });
		host.vfsUpsertFile("/repo/src/Component.svelte", "");
		using unregister = {
			[Symbol.dispose]: registerTypeScriptContentMapper({
				configFileNames: ["svelte.config.js"],
				extensions: [".svelte"],
				packageName: "svelte-mapper",
			}),
		};

		expect(
			getTypeScriptFileCacheImpacts(
				...createFile("/repo/src/Component.svelte"),
				host,
			).dependencies,
		).toEqual(["tsconfig.json"]);
	});
});
