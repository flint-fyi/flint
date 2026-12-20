import path from "node:path";

import { beforeEach, describe, expect, it, vi } from "vitest";

import type * as Platforms from "./tsrsBindingPlatforms.ts";

const mocks = vi.hoisted(() => ({
	existsSync: vi.fn<(filePath: string) => boolean>(),
	platform: "darwin-arm64",
	require: Object.assign(vi.fn<(id: string) => unknown>(), {
		resolve: vi.fn<(id: string) => string>(),
	}),
}));

vi.mock("node:fs", () => ({ existsSync: mocks.existsSync }));
vi.mock("node:module", () => ({ createRequire: () => mocks.require }));
vi.mock("./tsrsBindingPlatforms.ts", async (importOriginal) => ({
	...(await importOriginal<typeof Platforms>()),
	getTsrsBindingPlatformName: () => mocks.platform,
}));

const localBuild = path.join(import.meta.dirname, "../tsrs.node");
const packagePath =
	"/node_modules/@flint.fyi/tsrs-binding-darwin-arm64/tsrs.node";
const binding = { Session: vi.fn() };

async function loadTsrsBinding(): Promise<unknown> {
	vi.resetModules();
	const module = await import("./loadTsrsBinding.ts");
	return module.loadTsrsBinding();
}

describe("loadTsrsBinding", () => {
	beforeEach(() => {
		mocks.existsSync.mockReturnValue(false);
		mocks.platform = "darwin-arm64";
		mocks.require.mockReturnValue(binding);
		mocks.require.resolve.mockReturnValue(packagePath);
	});

	it("loads the local build when it exists", async () => {
		mocks.existsSync.mockImplementation((filePath) => filePath === localBuild);

		await expect(loadTsrsBinding()).resolves.toBe(binding);
		expect(mocks.require).toHaveBeenCalledWith(localBuild);
		expect(mocks.require.resolve).not.toHaveBeenCalled();
	});

	it("loads the platform's package when there is no local build", async () => {
		await expect(loadTsrsBinding()).resolves.toBe(binding);
		expect(mocks.require.resolve).toHaveBeenCalledWith(
			"@flint.fyi/tsrs-binding-darwin-arm64",
		);
		expect(mocks.require).toHaveBeenCalledWith(packagePath);
	});

	it("loads the musl package when the platform is musl Linux", async () => {
		mocks.platform = "linux-x64-musl";

		await expect(loadTsrsBinding()).resolves.toBe(binding);
		expect(mocks.require.resolve).toHaveBeenCalledWith(
			"@flint.fyi/tsrs-binding-linux-x64-musl",
		);
	});

	it("loads the addon only once when it is asked for twice", async () => {
		vi.resetModules();
		const module = await import("./loadTsrsBinding.ts");

		expect(module.loadTsrsBinding()).toBe(module.loadTsrsBinding());
		expect(mocks.require).toHaveBeenCalledTimes(1);
	});

	it("names the published platforms when there is no package for this one", async () => {
		mocks.platform = "win32-arm64";

		await expect(loadTsrsBinding()).rejects.toThrow(
			[
				"Flint's TypeScript language has no native tsrs binding for win32-arm64.",
				"It is published for: darwin-arm64, darwin-x64, linux-arm64-gnu, linux-arm64-musl, linux-x64-gnu, linux-x64-musl, win32-x64.",
			].join("\n"),
		);
		expect(mocks.require.resolve).not.toHaveBeenCalled();
	});

	it("says how to install the package when it is missing", async () => {
		const cause = new Error("Cannot find module");
		mocks.require.resolve.mockImplementation(() => {
			throw cause;
		});

		const error = await loadTsrsBinding().catch((caught: unknown) => caught);

		expect(error).toMatchObject({ cause });
		expect((error as Error).message).toMatchInlineSnapshot(`
			"Could not find @flint.fyi/tsrs-binding-darwin-arm64, which has Flint's native tsrs binding for darwin-arm64.
			Installing @flint.fyi/typescript-language adds it as an optional dependency, which package managers skip when they're told to omit optional dependencies, or when the lockfile or node_modules came from another platform.
			Reinstall your dependencies on this platform to add it."
		`);
	});

	it("says how to build the addon when the package is linked without it", async () => {
		const cause = new Error("Cannot find module");
		mocks.require.resolve.mockImplementation((id) => {
			if (id.endsWith("/package.json")) {
				return "/flint/packages/typescript-language/npm/darwin-arm64/package.json";
			}
			throw cause;
		});

		await expect(loadTsrsBinding()).rejects.toMatchObject({
			cause,
			message:
				"@flint.fyi/tsrs-binding-darwin-arm64 has no built tsrs binding. In Flint's repository, build it: pnpm --filter=typescript-language build:tsrs",
		});
	});

	it("names the package when its addon can't be loaded", async () => {
		const cause = new Error("dlopen failed");
		mocks.require.mockImplementation(() => {
			throw cause;
		});

		await expect(loadTsrsBinding()).rejects.toMatchObject({
			cause,
			message: `Could not load Flint's native tsrs binding from @flint.fyi/tsrs-binding-darwin-arm64 at ${packagePath}.`,
		});
	});

	it("says how to rebuild the local build when it can't be loaded", async () => {
		mocks.existsSync.mockReturnValue(true);
		mocks.require.mockImplementation(() => {
			throw new Error("dlopen failed");
		});

		await expect(loadTsrsBinding()).rejects.toThrow(
			`Could not load Flint's tsrs binding from ${localBuild}. Rebuild it from Flint's repository: pnpm --filter=typescript-language build:tsrs`,
		);
		expect(mocks.require.resolve).not.toHaveBeenCalled();
	});
});
