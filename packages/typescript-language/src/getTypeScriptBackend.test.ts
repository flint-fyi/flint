import { existsSync } from "node:fs";

import { afterEach, describe, expect, it, vi } from "vitest";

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

vi.mock(import("typescript-native"), async (importOriginal) => {
	const original = await importOriginal();
	return {
		...original,
		get version() {
			return mocks.typescriptVersion ?? original.version;
		},
	};
});

describe(getTypeScriptBackend, () => {
	afterEach(() => {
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
		vi.stubEnv("TSRS_FAST", undefined);

		const { cacheKey, executablePath } = getTypeScriptBackend();

		expect(cacheKey).toMatch(/^tsrs@\d\S*$/);
		expect(executablePath).toSatisfy(existsSync);
		expect(executablePath).toMatch(/[/\\]tsrs(?:\.exe)?$/);
	});

	it("returns a separate cache key when tsrs runs in fast mode", () => {
		vi.stubEnv("FLINT_EXPERIMENTAL_TYPESCRIPT_BACKEND", "tsrs");
		vi.stubEnv("TSRS_FAST", "0");
		const { cacheKey } = getTypeScriptBackend();
		vi.stubEnv("TSRS_FAST", "1");

		expect(getTypeScriptBackend().cacheKey).toBe(
			`${String(cacheKey)} TSRS_FAST=1`,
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

	it("throws when tsrs ports a different TypeScript version", () => {
		vi.stubEnv("FLINT_EXPERIMENTAL_TYPESCRIPT_BACKEND", "tsrs");
		mocks.typescriptVersion = "7.0.0";

		expect(getTypeScriptBackend).toThrow(
			/^tsrs \S+ ports TypeScript \S+, but this version of Flint needs a tsrs that ports TypeScript 7\.0\.0\.$/,
		);
	});
});
