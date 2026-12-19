// eslint-disable-next-line @typescript-eslint/no-restricted-imports -- TODO: Use Zod Mini in core package
import z from "zod/v4";

import { nullThrows } from "@flint.fyi/utils";

import packageJson from "../../package.json" with { type: "json" };
import type { CacheStorage } from "../types/cache.ts";
import { jsonCodec } from "../utils/codecs.ts";
import { cacheStorageSchemaObject } from "./cacheSchema.ts";

interface InternTable<Value> {
	getId: (value: Value) => number;
	values: Value[];
}

interface StoredCache {
	configs: StoredHash[];

	/**
	 * Distinct content hashes, since many paths can share one file's contents.
	 */
	contentHashes: string[];
	files: StoredFile[];
	flintCoreVersion: string;
	hashes: StoredHash[];
	pathLists: StoredPathList[];
	paths: StoredPath[];
}

type StoredFile = [
	path: number,
	contentHash: number,
	dependenciesPathList: number,
	missingDependenciesPathList: number,
	metadata?: Record<string, unknown>,
];

type StoredHash = [path: number, contentHash: number];

type StoredPath = [prefix: number, suffix: string];

type StoredPathList = [prefix: number, suffix: number[]];

function compareNumberArrays(
	first: readonly number[],
	second: readonly number[],
): number {
	const sharedLength = countSharedPrefix(first, second);
	if (sharedLength === first.length || sharedLength === second.length) {
		return first.length - second.length;
	}

	return (
		nullThrows(first[sharedLength], "First value exists") -
		nullThrows(second[sharedLength], "Second value exists")
	);
}

function countSharedPrefix<Item>(
	first: ArrayLike<Item>,
	second: ArrayLike<Item>,
): number {
	const maximum = Math.min(first.length, second.length);
	let length = 0;
	while (length < maximum && first[length] === second[length]) {
		length++;
	}
	return length;
}

/** Stores each distinct value once, giving it an id in first-seen order. */
function createInternTable<Value>(
	getKey: (value: Value) => string,
): InternTable<Value> {
	const values: Value[] = [];
	const keyToId = new Map<string, number>();

	return {
		getId: (value) => {
			const key = getKey(value);
			const existingId = keyToId.get(key);
			if (existingId !== undefined) {
				return existingId;
			}

			const newId = values.length;
			values.push(value);
			keyToId.set(key, newId);
			return newId;
		},
		values,
	};
}

function hasValidReferences(stored: StoredCache): boolean {
	const isPath = (reference: number): boolean =>
		reference < stored.paths.length;
	const isPathList = (reference: number): boolean =>
		reference < stored.pathLists.length;
	let previousLength = 0;
	for (const [prefix, suffix] of stored.paths) {
		if (prefix > previousLength) {
			return false;
		}
		previousLength = prefix + suffix.length;
	}
	previousLength = 0;
	for (const [prefix, references] of stored.pathLists) {
		if (prefix > previousLength || !references.every(isPath)) {
			return false;
		}
		previousLength = prefix + references.length;
	}
	const isHash = ([path, contentHash]: StoredHash): boolean =>
		isPath(path) && contentHash < stored.contentHashes.length;
	return (
		stored.configs.every(isHash) &&
		stored.hashes.every(isHash) &&
		stored.files.every(
			([path, contentHash, dependencies, missingDependencies]) =>
				isHash([path, contentHash]) &&
				isPathList(dependencies) &&
				isPathList(missingDependencies),
		)
	);
}

const referenceSchema = z.int().nonnegative();
const storedHashSchema = z.tuple([referenceSchema, referenceSchema]);
const storedCacheSchema: z.ZodType<StoredCache> = z
	.object({
		configs: z.array(storedHashSchema),
		contentHashes: z.array(z.string()),
		files: z.array(
			z.tuple([
				referenceSchema,
				referenceSchema,
				z.int().min(-1),
				z.int().min(-1),
				z.record(z.string(), z.unknown()).exactOptional(),
			]),
		),
		flintCoreVersion: z.literal(packageJson.version),
		hashes: z.array(storedHashSchema),
		pathLists: z.array(z.tuple([referenceSchema, z.array(referenceSchema)])),
		paths: z.array(z.tuple([referenceSchema, z.string()])),
	})
	.refine(hasValidReferences, "Invalid cached table reference or prefix.");

/** Paths and path lists share prefixes with the preceding table entry. */
function decodeCacheStorage(stored: StoredCache): CacheStorage {
	const paths: string[] = [];
	let previousPath = "";
	for (const [prefix, suffix] of stored.paths) {
		previousPath = previousPath.slice(0, prefix) + suffix;
		paths.push(previousPath);
	}
	const pathLists: string[][] = [];
	let previousPathList: string[] = [];
	for (const [prefix, suffix] of stored.pathLists) {
		previousPathList = previousPathList
			.slice(0, prefix)
			.concat(
				suffix.map((reference) =>
					nullThrows(paths[reference], "Cached path exists"),
				),
			);
		pathLists.push(previousPathList);
	}
	const getContentHash = (contentHash: number): string =>
		nullThrows(stored.contentHashes[contentHash], "Cached hash exists");
	const decodeHashes = (hashes: StoredHash[]): Record<string, string> =>
		Object.fromEntries(
			hashes.map(([path, contentHash]) => [
				nullThrows(paths[path], "Cached hash path exists"),
				getContentHash(contentHash),
			]),
		);
	return {
		configs: decodeHashes(stored.configs),
		files: Object.fromEntries(
			stored.files.map(
				([path, contentHash, dependencies, missingDependencies, metadata]) => [
					nullThrows(paths[path], "Cached file path exists"),
					{
						...metadata,
						...(dependencies !== -1 && {
							dependencies: nullThrows(
								pathLists[dependencies],
								"Cached dependencies exist",
							),
						}),
						hash: getContentHash(contentHash),
						...(missingDependencies !== -1 && {
							missingDependencies: nullThrows(
								pathLists[missingDependencies],
								"Cached missing dependencies exist",
							),
						}),
					},
				],
			),
		),
		hashes: decodeHashes(stored.hashes),
	};
}

function encodeCacheStorage(storage: CacheStorage): StoredCache {
	const pathTable = createInternTable((path: string) => path);
	const pathListTable = createInternTable((pathIds: number[]) =>
		pathIds.join(","),
	);
	const contentHashTable = createInternTable((hash: string) => hash);

	// Sorting paths lets each one share a longer prefix with the one before it.
	const allPaths = new Set([
		...Object.keys(storage.configs),
		...Object.keys(storage.hashes),
	]);
	for (const [path, { dependencies, missingDependencies }] of Object.entries(
		storage.files,
	)) {
		allPaths.add(path);
		for (const dependency of [
			...(dependencies ?? []),
			...(missingDependencies ?? []),
		]) {
			allPaths.add(dependency);
		}
	}
	for (const path of Array.from(allPaths).toSorted()) {
		pathTable.getId(path);
	}

	const getPathListId = (paths: readonly string[] | undefined): number =>
		paths ? pathListTable.getId(paths.map(pathTable.getId)) : -1;
	const encodeHashes = (hashes: Record<string, string>): StoredHash[] =>
		Object.entries(hashes).map(([path, hash]) => [
			pathTable.getId(path),
			contentHashTable.getId(hash),
		]);

	const files = Object.entries(storage.files).map(
		([path, { dependencies, hash, missingDependencies, ...metadata }]) => ({
			contentHashId: contentHashTable.getId(hash),
			dependenciesPathListId: getPathListId(dependencies),
			metadata,
			missingDependenciesPathListId: getPathListId(missingDependencies),
			pathId: pathTable.getId(path),
		}),
	);

	// Sorting path lists lets each one share a longer prefix with the one before it.
	const sortedPathLists = pathListTable.values
		.map((pathIds, pathListId) => ({ pathIds, pathListId }))
		.toSorted((first, second) =>
			compareNumberArrays(first.pathIds, second.pathIds),
		);
	const sortedIndexByPathListId = new Map(
		sortedPathLists.map(({ pathListId }, sortedIndex) => [
			pathListId,
			sortedIndex,
		]),
	);
	const toSortedIndex = (pathListId: number): number =>
		pathListId === -1
			? -1
			: nullThrows(sortedIndexByPathListId.get(pathListId), "Path list exists");

	return {
		configs: encodeHashes(storage.configs),
		contentHashes: contentHashTable.values,
		files: files.map(
			({
				contentHashId,
				dependenciesPathListId,
				metadata,
				missingDependenciesPathListId,
				pathId,
			}): StoredFile => {
				const entry: StoredFile = [
					pathId,
					contentHashId,
					toSortedIndex(dependenciesPathListId),
					toSortedIndex(missingDependenciesPathListId),
				];
				if (Object.keys(metadata).length) {
					entry.push(metadata);
				}
				return entry;
			},
		),
		flintCoreVersion: packageJson.version,
		hashes: encodeHashes(storage.hashes),
		pathLists: sortedPathLists.map(({ pathIds }, index): StoredPathList => {
			const sharedLength = countSharedPrefix(
				sortedPathLists[index - 1]?.pathIds ?? [],
				pathIds,
			);
			return [sharedLength, pathIds.slice(sharedLength)];
		}),
		paths: pathTable.values.map((path, index): StoredPath => {
			const sharedLength = countSharedPrefix(
				pathTable.values[index - 1] ?? "",
				path,
			);
			return [sharedLength, path.slice(sharedLength)];
		}),
	};
}

const compactCacheStorageSchema: z.ZodCodec<
	z.ZodType<StoredCache>,
	z.ZodType<CacheStorage>
> = z.codec(storedCacheSchema, cacheStorageSchemaObject, {
	decode: decodeCacheStorage,
	encode: (storage) => encodeCacheStorage(storage as CacheStorage),
});

export const cacheStorageSchema: z.ZodCodec<
	z.ZodString,
	z.ZodType<CacheStorage>
> = jsonCodec(compactCacheStorageSchema);
