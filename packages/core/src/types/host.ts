import type { commonlyIgnoredGlobs } from "../host/watcher.ts";

export interface FileSystemWatcher {
	watchDirectorySync: (
		directoryPathAbsolute: string,
		callback: LinterHostDirectoryWatcher,
		options: WatchDirectoryOptions,
	) => Disposable;
	watchFileSync: (
		filePathAbsolute: string,
		callback: LinterHostFileWatcher,
		options: WatchOptions,
	) => Disposable;
}

export interface LinterHost extends FileSystemWatcher {
	fileTypeSync(pathAbsolute: string): "directory" | "file" | undefined;
	getCurrentDirectory(): string;
	getFileTouchTime(filePath: string): Promise<number | undefined>;
	getFileTouchTimeSync(filePath: string): number | undefined;
	getRepositoryRoot(): string | undefined;

	/**
	 * Find a set of files relative to the cwd given a set of glob patterns.
	 * @param patterns An array of glob patterns, to be parsed by Picomatch with `{ dot: true }`.
	 * @param options An options bag, wherein you must set the cwd and exclusions.
	 */
	glob(patterns: string[], options: LinterHostGlobOptions): Promise<string[]>;

	/**
	 * Base64 SHA-256 hashes of files' bytes, by path, omitting files that don't exist.
	 * Paths that reach the same file, such as through links, may share one read.
	 */
	hashFiles(filePaths: Iterable<string>): Promise<Map<string, string>>;
	isCaseSensitiveFS(): boolean;
	readDirectory(
		directoryPathAbsolute: string,
	): Promise<LinterHostDirectoryEntry[]>;
	readDirectorySync(directoryPathAbsolute: string): LinterHostDirectoryEntry[];
	readFile(filePathAbsolute: string): Promise<string | undefined>;
	readFileSync(filePathAbsolute: string): string | undefined;
	writeFile(filePathAbsolute: string, content: string): Promise<void>;
	writeFileSync(filePathAbsolute: string, content: string): void;
}

export interface LinterHostDirectoryEntry {
	name: string;
	type: "directory" | "file";
}

export type LinterHostDirectoryWatcher = (filePathAbsolute: string) => void;

export type LinterHostFileWatcher = (event: LinterHostFileWatcherEvent) => void;

export type LinterHostFileWatcherEvent = "changed" | "created" | "deleted";

export interface LinterHostGlobOptions {
	cwd: string;
	/** Generally, you'll want to include {@linkcode commonlyIgnoredGlobs}. */
	exclude: string[];
}

export interface VFSLinterHost extends LinterHost {
	vfsDeleteFile(filePathAbsolute: string): void;
	vfsListFiles(): ReadonlyMap<string, string>;
	vfsUpsertFile(filePathAbsolute: string, content: string): void;
}

export interface WatchDirectoryOptions extends WatchOptions {
	recursive: boolean;
}

export interface WatchOptions {
	/**
	 * Literal, slash-prefixed path fragments excluded by disk directory watchers
	 * at any depth, such as "/node_modules". Not glob patterns or cwd-relative paths.
	 */
	ignoredPaths: string[];
	pollingInterval?: number;
}
