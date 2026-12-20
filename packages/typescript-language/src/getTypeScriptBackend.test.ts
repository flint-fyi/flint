import fs from "node:fs";
import { createRequire } from "node:module";
import { env } from "node:process";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { getTypeScriptBackend } from "./getTypeScriptBackend.ts";

const mocks = vi.hoisted(() => ({
	tsrsInstalled: true,
	typescriptVersion: undefined as string | undefined,
}));

vi.mock(import("node:module"), async (importOriginal) => {
	const original = await importOriginal();
	return {
		...original,
		createRequire: (from) => {
			const require = original.createRequire(from);
			return mocks.tsrsInstalled
				? require
				: Object.assign((id: string): unknown => require(id), require, {
						resolve: Object.assign((): never => {
							throw new Error("Cannot find module");
						}, require.resolve),
					});
		},
	};
});

// The installed tsrs may port an older TypeScript version than the one Flint uses.
vi.mock(import("typescript-native"), async (importOriginal) => ({
	...(await importOriginal()),
	get version() {
		return mocks.typescriptVersion ?? installedTsrs.tsrs.typescriptVersion;
	},
}));

const installedTsrs = createRequire(import.meta.url)("tsrs/package.json") as {
	tsrs: { typescriptVersion: string };
	version: string;
};

describe(getTypeScriptBackend, () => {
	beforeEach(() => {
		for (const name of Object.keys(env)) {
			if (name.startsWith("TSRS_")) {
				vi.stubEnv(name, undefined);
			}
		}
	});

	afterEach(() => {
		vi.restoreAllMocks();
		vi.unstubAllEnvs();
		mocks.tsrsInstalled = true;
		mocks.typescriptVersion = undefined;
	});

	it.each([undefined, "", "tsgo"])(
		"returns no overrides when the environment variable is %j",
		(name) => {
			vi.stubEnv("FLINT_EXPERIMENTAL_TYPESCRIPT_BACKEND", name);

			expect(getTypeScriptBackend()).toEqual({});
		},
	);

	it("returns the tsrs executable when the environment variable is tsrs", () => {
		vi.stubEnv("FLINT_EXPERIMENTAL_TYPESCRIPT_BACKEND", "tsrs");

		const { cacheKey, executablePath } = getTypeScriptBackend();

		expect(cacheKey).toBe(`tsrs@${installedTsrs.version}`);
		expect(executablePath).toSatisfy(fs.existsSync);
		expect(executablePath).toMatch(/[/\\]tsrs(?:\.exe)?$/);
	});

	it("adds every tsrs setting to the cache key when the environment has some", () => {
		vi.stubEnv("FLINT_EXPERIMENTAL_TYPESCRIPT_BACKEND", "tsrs");
		const { cacheKey } = getTypeScriptBackend();
		vi.stubEnv("TSRS_LAZY_MEMBERS", "1");
		vi.stubEnv("TSRS_FAST", "1");

		expect(getTypeScriptBackend().cacheKey).toBe(
			`${String(cacheKey)} TSRS_FAST=1 TSRS_LAZY_MEMBERS=1`,
		);
	});

	it("throws when the environment variable names an unknown backend", () => {
		vi.stubEnv("FLINT_EXPERIMENTAL_TYPESCRIPT_BACKEND", "unknown");

		expect(getTypeScriptBackend).toThrow(
			'FLINT_EXPERIMENTAL_TYPESCRIPT_BACKEND must be "tsgo" or "tsrs", but is "unknown".',
		);
	});

	it("throws when tsrs is not installed", () => {
		vi.stubEnv("FLINT_EXPERIMENTAL_TYPESCRIPT_BACKEND", "tsrs");
		mocks.tsrsInstalled = false;

		expect(getTypeScriptBackend).toThrow(
			'FLINT_EXPERIMENTAL_TYPESCRIPT_BACKEND is "tsrs", but the tsrs package is not installed.',
		);
	});

	it("throws when tsrs is replaced by one that ports a different TypeScript version", () => {
		vi.stubEnv("FLINT_EXPERIMENTAL_TYPESCRIPT_BACKEND", "tsrs");
		getTypeScriptBackend();
		vi.spyOn(fs, "readFileSync").mockReturnValueOnce(
			Buffer.from(
				JSON.stringify({
					tsrs: { typescriptVersion: "7.0.0" },
					version: "7.0.1",
				}),
			),
		);

		expect(getTypeScriptBackend).toThrow("tsrs 7.0.1 ports TypeScript 7.0.0");
	});

	it("throws when tsrs ports a different TypeScript version", () => {
		vi.stubEnv("FLINT_EXPERIMENTAL_TYPESCRIPT_BACKEND", "tsrs");
		mocks.typescriptVersion = "7.0.0";

		expect(getTypeScriptBackend).toThrow(
			/^tsrs \S+ ports TypeScript \S+, but this version of Flint needs a tsrs that ports TypeScript 7\.0\.0\.$/,
		);
	});
});
