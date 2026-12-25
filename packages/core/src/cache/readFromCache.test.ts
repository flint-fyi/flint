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
		"package.json": "{}",
		...files,
	})) {
		host.vfsUpsertFile(path, content);
	}

	host.vfsUpsertFile(
		cacheFilePath,
		cacheStorageSchema.encode({
			configs: {
				[configFilePath]: hash("config"),
				"package.json": hash("{}"),
			},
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
	const { cached } = await readFromCache(
		host,
		new Set(allFilePaths),
		configFilePath,
		cacheFilePath,
	);
	return cached && Array.from(cached.keys());
}

describe(readFromCache, () => {
	it("keeps a file cached when its content is unchanged", async () => {
		const host = createHostWithCache(
			{ [filePath]: "a" },
			{ files: { [filePath]: { hash: hash("a") } } },
		);

		expect(await read(host, [filePath])).toEqual([filePath]);
	});

	it("invalidates a file when its content changed", async () => {
		const host = createHostWithCache(
			{ [filePath]: "b" },
			{ files: { [filePath]: { hash: hash("a") } } },
		);

		expect(await read(host, [filePath])).toEqual([]);
	});

	it("invalidates every file when the config's content changed", async () => {
		const host = createHostWithCache(
			{ [configFilePath]: "changed", [filePath]: "a" },
			{ files: { [filePath]: { hash: hash("a") } } },
		);

		expect(await read(host, [filePath])).toBeUndefined();
	});

	it("invalidates every file when a global dependency's content changed", async () => {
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

		expect(await read(host, [filePath, globalPath])).toBeUndefined();
	});

	it("keeps a file cached when a dependency outside the lint set has unchanged content", async () => {
		const host = createHostWithCache(
			{ [dependencyPath]: "{}", [filePath]: "a" },
			{
				files: {
					[filePath]: { dependencies: [dependencyPath], hash: hash("a") },
				},
				hashes: { [dependencyPath]: hash("{}") },
			},
		);

		expect(await read(host, [filePath])).toEqual([filePath]);
	});

	it("invalidates a file when a dependency outside the lint set has changed content", async () => {
		const host = createHostWithCache(
			{ [dependencyPath]: "{ }", [filePath]: "a" },
			{
				files: {
					[filePath]: { dependencies: [dependencyPath], hash: hash("a") },
				},
				hashes: { [dependencyPath]: hash("{}") },
			},
		);

		expect(await read(host, [filePath])).toEqual([]);
	});

	it("invalidates a file when a dependency outside the lint set no longer exists", async () => {
		const host = createHostWithCache(
			{ [filePath]: "a" },
			{
				files: {
					[filePath]: { dependencies: [dependencyPath], hash: hash("a") },
				},
				hashes: { [dependencyPath]: hash("{}") },
			},
		);

		expect(await read(host, [filePath])).toEqual([]);
	});

	it("invalidates a file when a dependency outside the lint set didn't exist when the cache was written", async () => {
		const host = createHostWithCache(
			{ [dependencyPath]: "{}", [filePath]: "a" },
			{
				files: {
					[filePath]: { dependencies: [dependencyPath], hash: hash("a") },
				},
			},
		);

		expect(await read(host, [filePath])).toEqual([]);
	});

	it("keeps dependents cached when a dependency inside the lint set has changed content", async () => {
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

		expect(await read(host, [dependentPath, filePath])).toEqual([
			dependentPath,
		]);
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

		expect(await read(host, [filePath])).toEqual([filePath]);
	});
});
