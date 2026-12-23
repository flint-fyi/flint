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
	formatter?: StoredFormatter;
	pathLists: StoredPathList[];
	paths: StoredPath[];
}

type StoredConfig = [path: number, timestamp: number];

type StoredFile = [
	path: number,
	timestamp: number,
	dependenciesPathList: number,
	metadata?: Record<string, unknown>,
];

interface StoredFormatter {
	configs: StoredConfig[];
	name: string;
}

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
		(stored.formatter?.configs.every(([path]) => isPath(path)) ?? true) &&
		stored.files.every(
			([path, , dependencies]) => isPath(path) && isPathList(dependencies),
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
				z.record(z.string(), z.unknown()).exactOptional(),
			]),
		),
		flintCoreVersion: z.literal(packageJson.version),
		formatter: z
			.object({
				configs: z.array(z.tuple([referenceSchema, z.number()])),
				name: z.string(),
			})
			.exactOptional(),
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
	const decodeConfigs = (configs: StoredConfig[]): Record<string, number> =>
		Object.fromEntries(
			configs.map(([path, timestamp]) => [
				nullThrows(paths[path], "Cached config path exists"),
				timestamp,
			]),
		);

	return {
		configs: decodeConfigs(stored.configs),
		files: Object.fromEntries(
			stored.files.map(([path, timestamp, dependencies, metadata]) => [
				nullThrows(paths[path], "Cached file path exists"),
				{
					...metadata,
					...(dependencies !== -1 && {
						dependencies: nullThrows(
							pathLists[dependencies],
							"Cached dependencies exist",
						),
					}),
					timestamp,
				},
			]),
		),
		...(stored.formatter && {
			formatter: {
				configs: decodeConfigs(stored.formatter.configs),
				name: stored.formatter.name,
			},
		}),
	};
}

function encodeCacheStorage(storage: CacheStorage): StoredCache {
	const pathTable = createInternTable((path: string) => path);
	const pathListTable = createInternTable((pathIds: number[]) =>
		pathIds.join(","),
	);

	const files = Object.entries(storage.files).map(
		([path, { dependencies, timestamp, ...metadata }]) => {
			const pathId = pathTable.getId(path);
			return {
				dependenciesPathListId: dependencies
					? pathListTable.getId(dependencies.map(pathTable.getId))
					: -1,
				metadata,
				pathId,
				timestamp,
			};
		},
	);
	const encodeConfigs = (configs: Record<string, number>): StoredConfig[] =>
		Object.entries(configs).map(([path, timestamp]): StoredConfig => [
			pathTable.getId(path),
			timestamp,
		]);
	const configs = encodeConfigs(storage.configs);
	const formatter = storage.formatter && {
		configs: encodeConfigs(storage.formatter.configs),
		name: storage.formatter.name,
	};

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

	return {
		configs,
		files: files.map(
			({ dependenciesPathListId, metadata, pathId, timestamp }): StoredFile => {
				const entry: StoredFile = [
					pathId,
					timestamp,
					dependenciesPathListId === -1
						? -1
						: nullThrows(
								sortedIndexByPathListId.get(dependenciesPathListId),
								"Path list exists",
							),
				];
				if (Object.keys(metadata).length) {
					entry.push(metadata);
				}
				return entry;
			},
		),
		flintCoreVersion: packageJson.version,
		...(formatter && { formatter }),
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
