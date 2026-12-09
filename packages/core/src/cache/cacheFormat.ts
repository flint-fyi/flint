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
	configs: StoredConfig[];
	files: StoredFile[];
	flintCoreVersion: string;
	pathLists: StoredPathList[];
	paths: StoredPath[];
}

type StoredConfig = [path: number, timestamp: number];

type StoredFile = [
	path: number,
	timestamp: number,
	dependenciesPathList: number,
	missingDependenciesPathList: number,
	metadata?: Record<string, unknown>,
];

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
	return (
		stored.configs.every(([path]) => isPath(path)) &&
		stored.files.every(
			([path, , dependencies, missingDependencies]) =>
				isPath(path) &&
				isPathList(dependencies) &&
				isPathList(missingDependencies),
		)
	);
}

const referenceSchema = z.int().nonnegative();
const storedCacheSchema: z.ZodType<StoredCache> = z
	.object({
		configs: z.array(z.tuple([referenceSchema, z.number()])),
		files: z.array(
			z.tuple([
				referenceSchema,
				z.number(),
				z.int().min(-1),
				z.int().min(-1),
				z.record(z.string(), z.unknown()).exactOptional(),
			]),
		),
		flintCoreVersion: z.literal(packageJson.version),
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
	return {
		configs: Object.fromEntries(
			stored.configs.map(([path, timestamp]) => [
				nullThrows(paths[path], "Cached config path exists"),
				timestamp,
			]),
		),
		files: Object.fromEntries(
			stored.files.map(
				([path, timestamp, dependencies, missingDependencies, metadata]) => [
					nullThrows(paths[path], "Cached file path exists"),
					{
						...metadata,
						...(dependencies !== -1 && {
							dependencies: nullThrows(
								pathLists[dependencies],
								"Cached dependencies exist",
							),
						}),
						...(missingDependencies !== -1 && {
							missingDependencies: nullThrows(
								pathLists[missingDependencies],
								"Cached missing dependencies exist",
							),
						}),
						timestamp,
					},
				],
			),
		),
	};
}

function encodeCacheStorage(storage: CacheStorage): StoredCache {
	const pathTable = createInternTable((path: string) => path);
	const pathListTable = createInternTable((pathIds: number[]) =>
		pathIds.join(","),
	);

	const files = Object.entries(storage.files).map(
		([path, { dependencies, missingDependencies, timestamp, ...metadata }]) => {
			const pathId = pathTable.getId(path);
			const getPathListId = (paths: readonly string[] | undefined): number =>
				paths ? pathListTable.getId(paths.map(pathTable.getId)) : -1;
			return {
				dependenciesPathListId: getPathListId(dependencies),
				metadata,
				missingDependenciesPathListId: getPathListId(missingDependencies),
				pathId,
				timestamp,
			};
		},
	);
	const configs = Object.entries(storage.configs).map(
		([path, timestamp]): StoredConfig => [pathTable.getId(path), timestamp],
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
		configs,
		files: files.map(
			({
				dependenciesPathListId,
				metadata,
				missingDependenciesPathListId,
				pathId,
				timestamp,
			}): StoredFile => {
				const entry: StoredFile = [
					pathId,
					timestamp,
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
