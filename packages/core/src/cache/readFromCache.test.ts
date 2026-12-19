import { createHash } from "node:crypto";

import { describe, expect, it } from "vitest";

import { createVFSLinterHost } from "../host/createVFSLinterHost.ts";
import type { CacheStorage } from "../types/cache.ts";
import type { VFSLinterHost } from "../types/host.ts";
import { cacheStorageSchema } from "./cacheFormat.ts";
import { readFromCache } from "./readFromCache.ts";

const cacheFilePath = "/root/cache.json";
const configFilePath = "/root/flint.config.ts";
const dependencyPath = "/root/tsconfig.json";
const filePath = "/root/src/index.ts";
const installMarkerPath = "/root/node_modules/.package-lock.json";

function createHostWithCache(
	files: Record<string, string>,
	cache: Partial<CacheStorage> & Pick<CacheStorage, "files">,
): VFSLinterHost {
	const host = createVFSLinterHost({ caseSensitive: true, cwd: "/root" });

	for (const [path, content] of Object.entries({
		[configFilePath]: "config",
		...files,
	})) {
		host.vfsUpsertFile(path, content);
	}

	host.vfsUpsertFile(
		cacheFilePath,
		cacheStorageSchema.encode({
			configs: { [configFilePath]: hash("config") },
			hashes: {},
			...cache,
		}),
	);

	return host;
}

function hash(content: string): string {
	return createHash("sha256").update(content).digest("base64");
}

async function read(
	host: VFSLinterHost,
	allFilePaths: string[],
): Promise<string[] | undefined> {
	const checkpoint = await readFromCache(
		host,
		new Set(allFilePaths),
		configFilePath,
		cacheFilePath,
	);
	return checkpoint && Array.from(checkpoint.changedFilePaths);
}

describe(readFromCache, () => {
	it("reports no changes when a file's content is unchanged", async () => {
		const host = createHostWithCache(
			{ [filePath]: "a" },
			{ files: { [filePath]: { hash: hash("a") } } },
		);

		expect(await read(host, [filePath])).toEqual([]);
	});

	it("reports a file whose content changed", async () => {
		const host = createHostWithCache(
			{ [filePath]: "b" },
			{ files: { [filePath]: { hash: hash("a") } } },
		);

		expect(await read(host, [filePath])).toEqual([filePath]);
	});

	it("discards the cache when the config's content changed", async () => {
		const host = createHostWithCache(
			{ [configFilePath]: "changed", [filePath]: "a" },
			{ files: { [filePath]: { hash: hash("a") } } },
		);

		expect(await read(host, [filePath])).toBeUndefined();
	});

	it("discards the cache when the config was deleted", async () => {
		const host = createHostWithCache(
			{ [filePath]: "a" },
			{ files: { [filePath]: { hash: hash("a") } } },
		);
		host.vfsDeleteFile(configFilePath);

		expect(await read(host, [filePath])).toBeUndefined();
	});

	it("discards the cache when it was written for a different config", async () => {
		const otherConfigFilePath = "/root/flint.config.js";
		const host = createHostWithCache(
			{ [filePath]: "a", [otherConfigFilePath]: "config" },
			{ files: { [filePath]: { hash: hash("a") } } },
		);

		expect(
			await readFromCache(
				host,
				new Set([filePath]),
				otherConfigFilePath,
				cacheFilePath,
			),
		).toBeUndefined();
	});

	it("keeps the cache when a package.json no file depends on changes", async () => {
		const host = createHostWithCache(
			{ [filePath]: "a", "package.json": "{}" },
			{
				configs: {
					[configFilePath]: hash("config"),
					"package.json": hash("changed"),
				},
				files: { [filePath]: { hash: hash("a") } },
			},
		);

		expect(await read(host, [filePath])).toEqual([]);
	});

	it("reports no changes when a missing dependency is still missing", async () => {
		const host = createHostWithCache(
			{ [filePath]: "a" },
			{
				files: {
					[filePath]: {
						hash: hash("a"),
						missingDependencies: [dependencyPath],
					},
				},
			},
		);

		expect(await read(host, [filePath])).toEqual([]);
	});

	it("reports a missing dependency that was created", async () => {
		const host = createHostWithCache(
			{ [dependencyPath]: "{}", [filePath]: "a" },
			{
				files: {
					[filePath]: {
						hash: hash("a"),
						missingDependencies: [dependencyPath],
					},
				},
			},
		);

		expect(await read(host, [filePath])).toEqual([dependencyPath]);
	});

	it("reports a global dependency whose content changed", async () => {
		const globalPath = "/root/src/global.d.ts";
		const host = createHostWithCache(
			{ [filePath]: "a", [globalPath]: "changed" },
			{
				files: {
					[filePath]: { hash: hash("a") },
					[globalPath]: { hash: hash("global"), isGlobalDependency: true },
				},
			},
		);

		expect(await read(host, [filePath, globalPath])).toEqual([globalPath]);
	});

	it("reports no changes when a dependency outside the lint set has unchanged content", async () => {
		const host = createHostWithCache(
			{ [dependencyPath]: "{}", [filePath]: "a" },
			{
				files: {
					[filePath]: { dependencies: [dependencyPath], hash: hash("a") },
				},
				hashes: { [dependencyPath]: hash("{}") },
			},
		);

		expect(await read(host, [filePath])).toEqual([]);
	});

	it("reports a dependency outside the lint set whose content changed", async () => {
		const host = createHostWithCache(
			{ [dependencyPath]: "{ }", [filePath]: "a" },
			{
				files: {
					[filePath]: { dependencies: [dependencyPath], hash: hash("a") },
				},
				hashes: { [dependencyPath]: hash("{}") },
			},
		);

		expect(await read(host, [filePath])).toEqual([dependencyPath]);
	});

	it("reports a dependency outside the lint set that no longer exists", async () => {
		const host = createHostWithCache(
			{ [filePath]: "a" },
			{
				files: {
					[filePath]: { dependencies: [dependencyPath], hash: hash("a") },
				},
				hashes: { [dependencyPath]: hash("{}") },
			},
		);

		expect(await read(host, [filePath])).toEqual([dependencyPath]);
	});

	it("reports a dependency outside the lint set that didn't exist when the cache was written", async () => {
		const host = createHostWithCache(
			{ [dependencyPath]: "{}", [filePath]: "a" },
			{
				files: {
					[filePath]: { dependencies: [dependencyPath], hash: hash("a") },
				},
			},
		);

		expect(await read(host, [filePath])).toEqual([dependencyPath]);
	});

	it("reports only the changed file when a dependency inside the lint set has changed content", async () => {
		const dependentPath = "/root/src/dependent.ts";
		const host = createHostWithCache(
			{ [dependentPath]: "dependent", [filePath]: "changed" },
			{
				files: {
					[dependentPath]: {
						dependencies: [filePath],
						hash: hash("dependent"),
					},
					[filePath]: { hash: hash("a") },
				},
			},
		);

		expect(await read(host, [dependentPath, filePath])).toEqual([filePath]);
	});

	it("invalidates every file when an install marker changed content", async () => {
		const host = createHostWithCache(
			{ [filePath]: "a", [installMarkerPath]: "after" },
			{
				configs: {
					[configFilePath]: hash("config"),
					[installMarkerPath]: hash("before"),
					"package.json": hash("{}"),
				},
				files: { [filePath]: { hash: hash("a") } },
			},
		);

		expect(await read(host, [filePath])).toBeUndefined();
	});

	it("invalidates every file when an install marker appeared", async () => {
		const host = createHostWithCache(
			{ [filePath]: "a", [installMarkerPath]: "after" },
			{ files: { [filePath]: { hash: hash("a") } } },
		);

		expect(await read(host, [filePath])).toBeUndefined();
	});

	it("keeps files cached when an install marker is unchanged", async () => {
		const host = createHostWithCache(
			{ [filePath]: "a", [installMarkerPath]: "before" },
			{
				configs: {
					[configFilePath]: hash("config"),
					[installMarkerPath]: hash("before"),
					"package.json": hash("{}"),
				},
				files: { [filePath]: { hash: hash("a") } },
			},
		);

		expect(await read(host, [filePath])).toEqual([]);
	});
});
