import type * as fs from "node:fs";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

import { afterEach, describe, expect, it, vi } from "vitest";

import {
	getTsrsBindingPlatformName,
	tsrsBindingPlatforms,
} from "./tsrsBindingPlatforms.ts";

const mocks = vi.hoisted(() => ({
	readFileSync: vi.fn<(filePath: string, encoding: string) => string>(),
}));

vi.mock("node:fs", async (importOriginal) => {
	const actual = await importOriginal<typeof fs>();
	return {
		...actual,
		readFileSync: ((filePath: string, ...rest: [BufferEncoding]) =>
			filePath === "/usr/bin/ldd"
				? mocks.readFileSync(filePath, ...rest)
				: actual.readFileSync(filePath, ...rest)) as typeof actual.readFileSync,
	};
});

const packageRoot = path.join(import.meta.dirname, "..");

function mockReport(report: object | undefined): void {
	vi.spyOn(process.report, "getReport").mockImplementation(() => {
		if (!report) {
			throw new Error("Reports are disabled.");
		}
		return report;
	});
}

function readJson(filePath: string): Record<string, unknown> {
	return JSON.parse(
		readFileSync(path.join(packageRoot, filePath), "utf8"),
	) as Record<string, unknown>;
}

describe(getTsrsBindingPlatformName, () => {
	afterEach(() => {
		vi.restoreAllMocks();
	});

	it("returns the platform and architecture when the platform isn't Linux", () => {
		expect(getTsrsBindingPlatformName("darwin", "arm64")).toBe("darwin-arm64");
		expect(getTsrsBindingPlatformName("win32", "arm64")).toBe("win32-arm64");
		expect(mocks.readFileSync).not.toHaveBeenCalled();
	});

	it("adds gnu when Node.js reports a glibc version", () => {
		mockReport({ header: { glibcVersionRuntime: "2.35" }, sharedObjects: [] });

		expect(getTsrsBindingPlatformName("linux", "x64")).toBe("linux-x64-gnu");
		expect(mocks.readFileSync).not.toHaveBeenCalled();
	});

	it("adds musl when Node.js loaded musl's dynamic linker", () => {
		mockReport({
			header: {},
			sharedObjects: ["/lib/ld-musl-x86_64.so.1", "/usr/lib/libstdc++.so.6"],
		});

		expect(getTsrsBindingPlatformName("linux", "x64")).toBe("linux-x64-musl");
	});

	it("adds musl when Node.js loaded musl's C library", () => {
		mockReport({ header: {}, sharedObjects: ["/lib/libc.musl-aarch64.so.1"] });

		expect(getTsrsBindingPlatformName("linux", "arm64")).toBe(
			"linux-arm64-musl",
		);
	});

	it("adds musl when the report has no C library and ldd is musl's", () => {
		mockReport({ header: {}, sharedObjects: [] });
		mocks.readFileSync.mockReturnValue(
			"#!/bin/sh\nexec /lib/ld-musl-x86_64.so.1 --list",
		);

		expect(getTsrsBindingPlatformName("linux", "x64")).toBe("linux-x64-musl");
	});

	it("adds gnu when reports are unavailable and ldd is glibc's", () => {
		mockReport(undefined);
		mocks.readFileSync.mockReturnValue("#! /bin/bash\n# GNU C Library");

		expect(getTsrsBindingPlatformName("linux", "x64")).toBe("linux-x64-gnu");
	});

	it("adds gnu when reports are unavailable and there is no ldd", () => {
		mockReport(undefined);
		mocks.readFileSync.mockImplementation(() => {
			throw new Error("ENOENT");
		});

		expect(getTsrsBindingPlatformName("linux", "x64")).toBe("linux-x64-gnu");
	});

	it("leaves network information out of the report when it reads one", () => {
		const settings = process.report as typeof process.report & {
			excludeNetwork: boolean;
		};
		const excluded: boolean[] = [];
		vi.spyOn(process.report, "getReport").mockImplementation(() => {
			excluded.push(settings.excludeNetwork);
			return { header: { glibcVersionRuntime: "2.35" } };
		});
		const before = settings.excludeNetwork;

		getTsrsBindingPlatformName("linux", "x64");

		expect(excluded).toEqual([true]);
		expect(settings.excludeNetwork).toBe(before);
	});
});

describe("tsrs binding packages", () => {
	const typescriptLanguage = readJson("package.json");
	const platformNames = Object.keys(tsrsBindingPlatforms);

	it("has one package directory per platform when the platforms are listed", () => {
		expect(readdirSync(path.join(packageRoot, "npm")).toSorted()).toEqual(
			platformNames.toSorted(),
		);
	});

	it("pins each platform's package when it lists the optional dependencies", () => {
		expect(typescriptLanguage.optionalDependencies).toEqual(
			Object.fromEntries(
				platformNames.map((name) => [
					`@flint.fyi/tsrs-binding-${name}`,
					"workspace:*",
				]),
			),
		);
	});

	it.each(Object.entries(tsrsBindingPlatforms))(
		"matches %s's platform and the language's version when it describes its package",
		(name, { cpu, libc, os }) => {
			const packageJson = readJson(`npm/${name}/package.json`);

			expect(packageJson).toMatchObject({
				cpu: [cpu],
				exports: { ".": "./tsrs.node" },
				files: ["THIRD-PARTY-NOTICES.txt", "tsrs.node"],
				name: `@flint.fyi/tsrs-binding-${name}`,
				os: [os],
				repository: { directory: `packages/typescript-language/npm/${name}` },
				version: typescriptLanguage.version,
			});
			expect(packageJson.libc).toEqual(libc && [libc]);
		},
	);

	it.each(Object.entries(tsrsBindingPlatforms))(
		"names %s's Rust target after the same platform when it builds",
		(name, { cpu, libc, os, target }) => {
			const libcSuffix = libc && { glibc: "gnu", musl: "musl" }[libc];

			expect(name).toBe([os, cpu, libcSuffix].filter(Boolean).join("-"));
			expect(target).toBe(
				[
					{ arm64: "aarch64", x64: "x86_64" }[cpu],
					{
						darwin: "apple-darwin",
						linux: "unknown-linux",
						win32: "pc-windows-msvc",
					}[os],
					libcSuffix,
				]
					.filter(Boolean)
					.join("-"),
			);
		},
	);

	it("releases every package at the language's version when changesets bumps it", () => {
		const changesets = readJson("../../.changeset/config.json");

		expect(changesets.fixed).toContainEqual([
			"@flint.fyi/typescript-language",
			"@flint.fyi/tsrs-binding-*",
		]);
	});
});
