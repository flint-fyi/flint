import { createHash } from "node:crypto";
import fs from "node:fs";

import { findRootSync } from "@altano/repository-tools/findRootSync.js";
import { dirname, join, resolve } from "pathe";
import { glob as tinyglobby } from "tinyglobby";

import { dirnameKey, normalizePath, pathKey } from "@flint.fyi/utils";

import type {
	LinterHost,
	LinterHostDirectoryEntry,
	LinterHostFileWatcherEvent,
} from "../types/host.ts";
import { isFileSystemCaseSensitive } from "./isFileSystemCaseSensitive.ts";
import { isIgnoredRelativePath } from "./watcher.ts";

interface SharedWatcher<Args extends unknown[]> {
	subscribers: Set<{ callback: (...args: Args) => void }>;
	watcher: Disposable;
}

export function createDiskBackedLinterHost(cwd: string): LinterHost {
	const caseSensitiveFs = isFileSystemCaseSensitive();
	cwd = normalizePath(cwd);
	const foundRepositoryRoot = findRootSync(cwd);
	const repositoryRoot =
		foundRepositoryRoot == null
			? undefined
			: normalizePath(foundRepositoryRoot);

	const sharedDirectoryWatchers = new Map<
		string,
		SharedWatcher<[filePathAbsolute: string]>
	>();
	const sharedFileWatchers = new Map<
		string,
		SharedWatcher<[event: LinterHostFileWatcherEvent]>
	>();

	function createWatcher(
		normalizedWatchPath: string,
		recursive: boolean,
		pollingInterval: number,
		callback: (
			normalizedChangedFilePath: null | string,
			event: LinterHostFileWatcherEvent,
		) => void,
		ignore?: (relativePath: string) => boolean,
	): Disposable {
		const normalizedWatchBasename = normalizedWatchPath.slice(
			normalizedWatchPath.lastIndexOf("/") + 1,
		);
		let exists = fs.existsSync(normalizedWatchPath);
		let unwatch: () => void = exists ? watchPresent() : watchMissing();

		function statAndEmitIfChanged(
			changedFileName: null | string,
			existsNow: boolean | null = null,
		) {
			if (changedFileName != null) {
				changedFileName = normalizePath(changedFileName);
			}
			existsNow ??= fs.existsSync(normalizedWatchPath);
			if (existsNow) {
				callback(changedFileName, exists ? "changed" : "created");
			} else {
				callback(changedFileName, "deleted");
			}
			exists = existsNow;
			return exists;
		}

		// fs.watch is more performant than fs.watchFile,
		// we use it when file exists on disk
		function watchPresent() {
			const watcher = fs
				.watch(
					normalizedWatchPath,
					{
						ignore:
							ignore &&
							((filename) =>
								// Root deletion can report a basename or Windows namespaced path.
								// Let the callback handle it so watching resumes after recreation.
								filename !== normalizedWatchBasename &&
								!filename.startsWith("\\\\?\\") &&
								ignore(filename)),
						persistent: true,
						recursive,
					},
					(_event, filename) => {
						if (unwatched) {
							return;
						}
						// C:/foo is a directory
						// fs.watch('C:/foo')
						// C:/foo deleted
						// fs.watch emits \\?\C:\foo
						// See https://learn.microsoft.com/en-us/dotnet/standard/io/file-path-formats
						if (filename?.startsWith("\\\\?\\")) {
							filename = filename.slice("\\\\?\\".length);
						}
						if (filename === normalizedWatchBasename) {
							// /foo/bar is a directory
							// /foo/bar/bar is a file
							// fs.watch('/foo/bar')
							// /foo/bar/bar deleted -> filename === bar
							// /foo/bar deleted -> filename === bar
							const changedPath = fs
								.statSync(normalizedWatchPath, { throwIfNoEntry: false })
								?.isDirectory()
								? normalizePath(resolve(normalizedWatchPath, filename))
								: normalizedWatchPath;

							if (statAndEmitIfChanged(changedPath)) {
								return;
							}
						}
						if (!fs.existsSync(normalizedWatchPath)) {
							statAndEmitIfChanged(normalizedWatchPath, false);
						} else if (
							statAndEmitIfChanged(
								filename == null
									? null
									: normalizePath(resolve(normalizedWatchPath, filename)),
							)
						) {
							return;
						}
						unwatchSelf();
						unwatch = watchMissing();
					},
				)
				.on("error", () => {
					// parent dir deleted
					if (unwatched) {
						return;
					}
					unwatchSelf();
					unwatch = watchMissing();
				});
			let unwatched = false;
			const unwatchSelf = () => {
				unwatched = true;
				watcher.close();
			};
			return unwatchSelf;
		}

		// fs.watchFile uses polling and therefore is less performant,
		// we fallback to it when the file doesn't exist on disk
		function watchMissing() {
			const listener: fs.StatsListener = (curr, prev) => {
				if (unwatched) {
					return;
				}
				if (curr.mtimeMs === prev.mtimeMs || curr.mtimeMs === 0) {
					return;
				}
				if (!statAndEmitIfChanged(normalizedWatchPath)) {
					return;
				}
				fs.unwatchFile(normalizedWatchPath, listener);
				unwatchSelf();
				unwatch = watchPresent();
			};
			fs.watchFile(
				normalizedWatchPath,
				{ interval: pollingInterval, persistent: true },
				listener,
			);
			let unwatched = false;
			const unwatchSelf = () => {
				unwatched = true;
				fs.unwatchFile(normalizedWatchPath, listener);
			};
			return unwatchSelf;
		}
		return {
			[Symbol.dispose]() {
				unwatch();
			},
		};
	}

	return {
		fileTypeSync(pathAbsolute) {
			const stat = fs.statSync(pathAbsolute, { throwIfNoEntry: false });
			if (stat?.isDirectory()) {
				return "directory";
			}
			if (stat?.isFile()) {
				return "file";
			}
			return;
		},
		getCurrentDirectory() {
			return cwd;
		},
		async getFileTouchTime(filePath) {
			const stat = await fs.promises.stat(filePath, { throwIfNoEntry: false });
			return stat?.mtimeMs;
		},
		getFileTouchTimeSync(filePath) {
			return fs.statSync(filePath, { throwIfNoEntry: false })?.mtimeMs;
		},
		getRepositoryRoot() {
			return repositoryRoot;
		},
		async glob(patterns, options) {
			const entries = await tinyglobby(patterns, {
				cwd: options.cwd,
				dot: true,
				ignore: options.exclude,
			});
			return entries.map((entry) => normalizePath(entry));
		},
		async hashFiles(filePaths) {
			// stat follows links, so its device and inode identify the file each path reaches.
			// Thousands of promise-based stats cost over ten times as much as synchronous ones.
			const pathsByFile = new Map<string, [string, ...string[]]>();
			for (const filePath of new Set(filePaths)) {
				const stat = fs.statSync(filePath, { throwIfNoEntry: false });
				if (!stat?.isFile()) {
					continue;
				}
				const fileId = `${stat.dev}:${stat.ino}`;
				const paths = pathsByFile.get(fileId);
				if (paths) {
					paths.push(filePath);
				} else {
					pathsByFile.set(fileId, [filePath]);
				}
			}

			const hashes = new Map<string, string>();
			await Promise.all(
				Array.from(pathsByFile.values(), async (paths) => {
					try {
						const hash = createHash("sha256")
							.update(await fs.promises.readFile(paths[0]))
							.digest("base64");
						for (const filePath of paths) {
							hashes.set(filePath, hash);
						}
					} catch {
						return;
					}
				}),
			);
			return hashes;
		},
		isCaseSensitiveFS() {
			return caseSensitiveFs;
		},
		async readDirectory(directoryPathAbsolute) {
			const dirents = await fs.promises.readdir(directoryPathAbsolute, {
				withFileTypes: true,
			});

			const result = await Promise.all(
				dirents.map(async (entry): Promise<[] | LinterHostDirectoryEntry> => {
					const stat = entry.isSymbolicLink()
						? await fs.promises.stat(join(directoryPathAbsolute, entry.name), {
								throwIfNoEntry: false,
							})
						: entry;
					if (stat?.isDirectory()) {
						return { name: entry.name, type: "directory" };
					} else if (stat?.isFile()) {
						return { name: entry.name, type: "file" };
					}

					return [];
				}),
			);

			return result.flat();
		},
		readDirectorySync(directoryPathAbsolute) {
			const result: LinterHostDirectoryEntry[] = [];
			const dirents = fs.readdirSync(directoryPathAbsolute, {
				withFileTypes: true,
			});

			for (const entry of dirents) {
				const stat = entry.isSymbolicLink()
					? fs.statSync(join(directoryPathAbsolute, entry.name), {
							throwIfNoEntry: false,
						})
					: entry;
				if (stat?.isDirectory()) {
					result.push({ name: entry.name, type: "directory" });
				} else if (stat?.isFile()) {
					result.push({ name: entry.name, type: "file" });
				}
			}

			return result;
		},
		async readFile(filePathAbsolute) {
			try {
				return await fs.promises.readFile(filePathAbsolute, "utf8");
			} catch {
				return;
			}
		},
		readFileSync(filePathAbsolute) {
			try {
				return fs.readFileSync(filePathAbsolute, "utf8");
			} catch {
				return;
			}
		},
		watchDirectorySync(directoryPathAbsolute, callback, options) {
			directoryPathAbsolute = normalizePath(directoryPathAbsolute);
			const dirKey = pathKey(directoryPathAbsolute, caseSensitiveFs);
			const dirKeySlash = dirnameKey(directoryPathAbsolute, caseSensitiveFs);

			function isIgnoredPath(normalizedChangedFilePath: string): boolean {
				const changedKey = pathKey(normalizedChangedFilePath, caseSensitiveFs);
				if (changedKey === dirKey) {
					return false;
				}
				let relative = normalizedChangedFilePath;
				if (changedKey.startsWith(dirKeySlash)) {
					relative = relative.slice(directoryPathAbsolute.length);
				}
				return isIgnoredRelativePath(relative, options.ignoredPaths);
			}

			const pollingInterval = options.pollingInterval ?? 2000;

			return watchShared(
				sharedDirectoryWatchers,
				JSON.stringify([
					dirKey,
					options.recursive,
					pollingInterval,
					options.ignoredPaths,
				]),
				callback,
				(notify) =>
					createWatcher(
						directoryPathAbsolute,
						options.recursive,
						pollingInterval,
						(normalizedChangedFilePath) => {
							normalizedChangedFilePath ??= directoryPathAbsolute;
							if (!isIgnoredPath(normalizedChangedFilePath)) {
								notify(normalizedChangedFilePath);
							}
						},
						options.ignoredPaths.length
							? (relativePath) =>
									isIgnoredPath(
										normalizePath(resolve(directoryPathAbsolute, relativePath)),
									)
							: undefined,
					),
			);
		},
		watchFileSync(filePathAbsolute, callback, options) {
			const watchKey = pathKey(filePathAbsolute, caseSensitiveFs);
			const pollingInterval = options.pollingInterval ?? 2000;

			return watchShared(
				sharedFileWatchers,
				JSON.stringify([watchKey, pollingInterval]),
				callback,
				(notify) =>
					createWatcher(
						filePathAbsolute,
						false,
						pollingInterval,
						(normalizedChangedFilePath, event) => {
							if (
								normalizedChangedFilePath != null &&
								pathKey(normalizedChangedFilePath, caseSensitiveFs) === watchKey
							) {
								notify(event);
							}
						},
					),
			);
		},
		async writeFile(filePathAbsolute, content) {
			// Create missing parent directories so a single writeFile call always
			// succeeds, with no separate mkdir step for callers.
			await fs.promises.mkdir(dirname(filePathAbsolute), {
				recursive: true,
			});

			await fs.promises.writeFile(filePathAbsolute, content, "utf8");
		},
		writeFileSync(filePathAbsolute, content) {
			fs.mkdirSync(dirname(filePathAbsolute), { recursive: true });
			fs.writeFileSync(filePathAbsolute, content, "utf8");
		},
	};
}

function watchShared<Args extends unknown[]>(
	sharedWatchers: Map<string, SharedWatcher<Args>>,
	key: string,
	callback: (...args: Args) => void,
	openWatcher: (notify: (...args: Args) => void) => Disposable,
): Disposable {
	let sharedWatcher = sharedWatchers.get(key);
	if (!sharedWatcher) {
		const subscribers = new Set<{ callback: (...args: Args) => void }>();
		sharedWatcher = {
			subscribers,
			watcher: openWatcher((...args) => {
				for (const subscriber of Array.from(subscribers)) {
					if (subscribers.has(subscriber)) {
						subscriber.callback(...args);
					}
				}
			}),
		};
		sharedWatchers.set(key, sharedWatcher);
	}

	const subscriber = { callback };
	const { subscribers, watcher } = sharedWatcher;
	subscribers.add(subscriber);

	return {
		[Symbol.dispose]() {
			if (!subscribers.delete(subscriber) || subscribers.size) {
				return;
			}

			sharedWatchers.delete(key);
			watcher[Symbol.dispose]();
		},
	};
}
