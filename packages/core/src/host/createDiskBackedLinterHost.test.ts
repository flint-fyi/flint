import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { setTimeout as sleep } from "node:timers/promises";

import {
	afterAll,
	afterEach,
	beforeEach,
	describe,
	expect,
	it,
	vi,
	type Mock,
} from "vitest";

import { normalizePath } from "@flint.fyi/utils";

import { createDiskBackedLinterHost } from "./createDiskBackedLinterHost.ts";
import { createVFSLinterHost } from "./createVFSLinterHost.ts";
import { commonlyIgnoredGlobs } from "./watcher.ts";

const INTEGRATION_DIR_NAME = ".flint-disk-backed-linter-host-integration-tests";

function findUpNodeModules(startDir: string): string {
	let current = startDir;
	while (true) {
		const candidate = path.join(current, "node_modules");
		if (fs.existsSync(candidate)) {
			return candidate;
		}
		const parent = path.dirname(current);
		if (parent === current) {
			throw new Error("Could not find node_modules directory.");
		}
		current = parent;
	}
}

describe("createDiskBackedLinterHost", () => {
	const integrationRoot = path.join(
		findUpNodeModules(import.meta.dirname),
		INTEGRATION_DIR_NAME,
	);

	beforeEach(() => {
		fs.rmSync(integrationRoot, { force: true, recursive: true });
		fs.mkdirSync(integrationRoot, { recursive: true });
	});

	afterAll(() => {
		fs.rmSync(integrationRoot, { force: true, recursive: true });
	});

	it("normalizes cwd", () => {
		const host = createDiskBackedLinterHost(integrationRoot + "/dir/..");

		expect(host.getCurrentDirectory()).toEqual(normalizePath(integrationRoot));
	});

	it("stats files and directories", () => {
		const host = createDiskBackedLinterHost(integrationRoot);
		const filePath = path.join(integrationRoot, "file.txt");
		const dirPath = path.join(integrationRoot, "dir");
		const missingPath = path.join(integrationRoot, "missing.txt");

		fs.writeFileSync(filePath, "hello");
		fs.mkdirSync(dirPath, { recursive: true });

		expect(host.fileTypeSync(filePath)).toEqual("file");
		expect(host.fileTypeSync(dirPath)).toEqual("directory");
		expect(host.fileTypeSync(missingPath)).toEqual(undefined);
	});

	it("hashes file bytes the same way as a VFS host over it, through links", async () => {
		const diskHost = createDiskBackedLinterHost(integrationRoot);
		const vfsHost = createVFSLinterHost({ baseHost: diskHost });
		const diskPath = normalizePath(path.join(integrationRoot, "disk.ts"));
		const linkPath = normalizePath(path.join(integrationRoot, "link.ts"));
		const otherPath = normalizePath(path.join(integrationRoot, "other.ts"));
		const missingPath = normalizePath(path.join(integrationRoot, "missing.ts"));
		const vfsPath = normalizePath(path.join(integrationRoot, "vfs.ts"));
		const content = "export const value = '\\u00E9\\u{1F600}';\\n";
		fs.writeFileSync(diskPath, content);
		fs.symlinkSync(diskPath, linkPath);
		fs.writeFileSync(otherPath, "other");
		vfsHost.vfsUpsertFile(vfsPath, content);
		const expected = createHash("sha256").update(content).digest("base64");

		expect(
			await diskHost.hashFiles([diskPath, linkPath, otherPath, missingPath]),
		).toEqual(
			new Map([
				[diskPath, expected],
				[linkPath, expected],
				[otherPath, createHash("sha256").update("other").digest("base64")],
			]),
		);
		expect(await vfsHost.hashFiles([diskPath, vfsPath, missingPath])).toEqual(
			new Map([
				[diskPath, expected],
				[vfsPath, expected],
			]),
		);
	});

	it.each(["missing/file.txt", "file.txt/child.txt"])(
		"returns undefined for file type of %s",
		(relativePath) => {
			const host = createDiskBackedLinterHost(integrationRoot);
			fs.writeFileSync(path.join(integrationRoot, "file.txt"), "hello");

			expect(
				host.fileTypeSync(path.join(integrationRoot, relativePath)),
			).toBeUndefined();
		},
	);

	it.each(["EACCES", "EIO"])(
		"preserves %s errors when checking file types and resolving symlinks",
		async (code) => {
			const host = createDiskBackedLinterHost(integrationRoot);
			const directoryPath = path.join(integrationRoot, "dir");
			fs.mkdirSync(directoryPath);
			fs.symlinkSync(
				directoryPath,
				path.join(integrationRoot, "link"),
				"junction",
			);
			const error = Object.assign(new Error("Cannot stat entry"), { code });
			using asynchronousStat = vi
				.spyOn(fs.promises, "stat")
				.mockRejectedValue(error);
			using synchronousStat = vi
				.spyOn(fs, "statSync")
				.mockImplementation(() => {
					throw error;
				});

			expect(() => host.fileTypeSync(directoryPath)).toThrow(error);
			expect(() => host.readDirectorySync(integrationRoot)).toThrow(error);
			await expect(host.readDirectory(integrationRoot)).rejects.toBe(error);
			expect(asynchronousStat).toHaveBeenCalledWith(
				normalizePath(path.join(integrationRoot, "link")),
				{ throwIfNoEntry: false },
			);
			expect(synchronousStat).toHaveBeenCalledWith(
				normalizePath(path.join(integrationRoot, "link")),
				{ throwIfNoEntry: false },
			);
		},
	);

	describe("file touch times", () => {
		it("returns the modification time of an existing file", async () => {
			const host = createDiskBackedLinterHost(integrationRoot);
			const filePath = path.join(integrationRoot, "file.txt");
			const touchTime = new Date("2025-01-02T03:04:05.000Z");
			fs.writeFileSync(filePath, "hello");
			fs.utimesSync(filePath, touchTime, touchTime);

			await expect(host.getFileTouchTime(filePath)).resolves.toBe(
				touchTime.getTime(),
			);
			expect(host.getFileTouchTimeSync(filePath)).toBe(touchTime.getTime());
		});

		it.each(["missing.txt", "missing/file.txt", "file.txt/child.txt"])(
			"returns undefined for missing path %s",
			async (relativePath) => {
				const host = createDiskBackedLinterHost(integrationRoot);
				fs.writeFileSync(path.join(integrationRoot, "file.txt"), "hello");
				const filePath = path.join(integrationRoot, relativePath);

				await expect(host.getFileTouchTime(filePath)).resolves.toBeUndefined();
				expect(host.getFileTouchTimeSync(filePath)).toBeUndefined();
			},
		);

		it.each(["EACCES", "EIO"])("preserves %s errors", async (code) => {
			const host = createDiskBackedLinterHost(integrationRoot);
			const filePath = path.join(integrationRoot, "file.txt");
			const error = Object.assign(new Error("Cannot stat file"), { code });
			using asynchronousStat = vi
				.spyOn(fs.promises, "stat")
				.mockRejectedValue(error);
			using synchronousStat = vi
				.spyOn(fs, "statSync")
				.mockImplementation(() => {
					throw error;
				});

			await expect(host.getFileTouchTime(filePath)).rejects.toBe(error);
			expect(() => host.getFileTouchTimeSync(filePath)).toThrow(error);
			expect(asynchronousStat).toHaveBeenCalledWith(filePath, {
				throwIfNoEntry: false,
			});
			expect(synchronousStat).toHaveBeenCalledWith(filePath, {
				throwIfNoEntry: false,
			});
		});
	});

	it("finds the repository root from a nested file", () => {
		const repositoryRoot = path.join(integrationRoot, "repo");
		const packageDirectory = path.join(repositoryRoot, "packages/core");
		fs.mkdirSync(packageDirectory, { recursive: true });
		fs.writeFileSync(path.join(packageDirectory, "package.json"), "{}");
		execFileSync("git", ["init", "--quiet"], { cwd: repositoryRoot });

		const host = createDiskBackedLinterHost(repositoryRoot);

		expect(host.getRepositoryRoot()).toEqual(normalizePath(repositoryRoot));
	});

	it("memoizes the repository root", () => {
		const repositoryRoot = path.join(integrationRoot, "repo");
		const packageDirectory = path.join(repositoryRoot, "packages/core");
		fs.mkdirSync(packageDirectory, { recursive: true });
		fs.writeFileSync(path.join(packageDirectory, "package.json"), "{}");
		execFileSync("git", ["init", "--quiet"], { cwd: repositoryRoot });

		const host = createDiskBackedLinterHost(packageDirectory);

		expect(host.getRepositoryRoot()).toEqual(normalizePath(repositoryRoot));

		fs.rmSync(path.join(repositoryRoot, ".git"), {
			force: true,
			recursive: true,
		});

		expect(host.getRepositoryRoot()).toEqual(normalizePath(repositoryRoot));
	});

	it("reads file contents", () => {
		const host = createDiskBackedLinterHost(integrationRoot);
		const filePath = path.join(integrationRoot, "file.txt");

		fs.writeFileSync(filePath, "hello");

		expect(host.readFileSync(filePath)).toEqual("hello");
	});

	it("lists directory entries and resolves directory symlinks", () => {
		const host = createDiskBackedLinterHost(integrationRoot);
		const dirPath = path.join(integrationRoot, "dir");
		const dirLink = path.join(integrationRoot, "dir-link");

		fs.mkdirSync(dirPath, { recursive: true });
		fs.symlinkSync(dirPath, dirLink, "junction");

		const entries = host.readDirectorySync(integrationRoot);
		const sortedEntries = entries
			.map((entry) => ({ name: entry.name, type: entry.type }))
			.toSorted((a, b) => a.name.localeCompare(b.name));

		expect(sortedEntries).toStrictEqual([
			{ name: "dir", type: "directory" },
			{ name: "dir-link", type: "directory" },
		]);
	});

	// junctions can be created only for directories on win32
	it.skipIf(process.platform === "win32")(
		"lists directory entries and resolves file symlinks",
		() => {
			const host = createDiskBackedLinterHost(integrationRoot);
			const filePath = path.join(integrationRoot, "file.txt");
			const fileLink = path.join(integrationRoot, "file-link.txt");
			const brokenLink = path.join(integrationRoot, "broken-link");
			const missingPath = path.join(integrationRoot, "missing.txt");

			fs.writeFileSync(filePath, "hello");
			fs.symlinkSync(filePath, fileLink);
			fs.symlinkSync(missingPath, brokenLink);

			const entries = host.readDirectorySync(integrationRoot);
			const sortedEntries = entries
				.map((entry) => ({ name: entry.name, type: entry.type }))
				.toSorted((a, b) => a.name.localeCompare(b.name));

			expect(sortedEntries).toStrictEqual([
				{ name: "file-link.txt", type: "file" },
				{ name: "file.txt", type: "file" },
			]);
		},
	);

	describe("watchFileSync", () => {
		it("reports creation", async () => {
			const host = createDiskBackedLinterHost(integrationRoot);
			const filePath = path.join(integrationRoot, "watch.txt");
			const onEvent = vi.fn();
			using _ = host.watchFileSync(filePath, onEvent, {
				ignoredPaths: [],
				pollingInterval: 10,
			});

			await sleep(50);

			fs.writeFileSync(filePath, "first");
			await vi.waitFor(() => {
				expect(onEvent).toHaveBeenCalledWith("created");
			});
		});

		it("reports editing", async () => {
			const host = createDiskBackedLinterHost(integrationRoot);
			const filePath = path.posix.join(integrationRoot, "watch-change.txt");
			fs.writeFileSync(filePath, "first");
			const onEvent = vi.fn();
			using _ = host.watchFileSync(filePath, onEvent, { ignoredPaths: [] });

			await sleep(50);

			fs.writeFileSync(filePath, "second");
			await vi.waitFor(() => {
				expect(onEvent).toHaveBeenCalledWith("changed");
			});
		});

		it("reports deletion", async () => {
			const host = createDiskBackedLinterHost(integrationRoot);
			const filePath = path.join(integrationRoot, "watch-delete.txt");
			fs.writeFileSync(filePath, "first");
			const onEvent = vi.fn();
			using _ = host.watchFileSync(filePath, onEvent, { ignoredPaths: [] });

			await sleep(50);

			fs.rmSync(filePath);
			await vi.waitFor(() => {
				expect(onEvent).toHaveBeenCalledWith("deleted");
			});
		});

		it("watches missing files through create-delete-create", async () => {
			const host = createDiskBackedLinterHost(integrationRoot);
			const filePath = path.join(integrationRoot, "watch-recreate.txt");
			const onEvent = vi.fn();
			using _ = host.watchFileSync(filePath, onEvent, {
				ignoredPaths: [],
				pollingInterval: 10,
			});

			await sleep(50);

			fs.writeFileSync(filePath, "first");
			await vi.waitFor(() => {
				expect(onEvent).toHaveBeenCalledWith("created");
			});
			onEvent.mockClear();

			fs.rmSync(filePath);
			await vi.waitFor(() => {
				expect(onEvent).toHaveBeenCalledWith("deleted");
			});
			onEvent.mockClear();

			fs.writeFileSync(filePath, "second");
			await vi.waitFor(() => {
				expect(onEvent).toHaveBeenCalledWith("created");
			});
		});

		it("watches deeply nested files across directory removal and recreation", async () => {
			const host = createDiskBackedLinterHost(integrationRoot);
			const firstDir = path.join(integrationRoot, "first");
			const secondDir = path.join(firstDir, "second");
			const filePath = path.join(secondDir, "deep.txt");
			const onEvent = vi.fn();
			using _ = host.watchFileSync(filePath, onEvent, {
				ignoredPaths: [],
				pollingInterval: 10,
			});

			await sleep(50);

			fs.mkdirSync(firstDir, { recursive: true });
			fs.mkdirSync(secondDir, { recursive: true });
			fs.writeFileSync(filePath, "content");

			await vi.waitFor(() => {
				expect(onEvent).toHaveBeenCalledWith("created");
			});
			onEvent.mockClear();

			fs.rmSync(secondDir, { force: true, recursive: true });

			await vi.waitFor(() => {
				expect(onEvent).toHaveBeenCalledWith("deleted");
			});
			onEvent.mockClear();

			fs.mkdirSync(secondDir, { recursive: true });
			fs.writeFileSync(filePath, "content");

			await vi.waitFor(() => {
				expect(onEvent).toHaveBeenCalledWith("created");
			});
			onEvent.mockClear();

			fs.rmSync(firstDir, { force: true, recursive: true });

			await vi.waitFor(() => {
				expect(onEvent).toHaveBeenCalledWith("deleted");
			});
			onEvent.mockClear();

			fs.mkdirSync(secondDir, { recursive: true });
			fs.writeFileSync(filePath, "content");

			await vi.waitFor(() => {
				expect(onEvent).toHaveBeenCalledWith("created");
			});
		});

		it("disposes file watchers", async () => {
			const host = createDiskBackedLinterHost(integrationRoot);
			const filePath = path.join(integrationRoot, "disposed.txt");
			const onEvent = vi.fn();
			{
				using _ = host.watchFileSync(filePath, onEvent, { ignoredPaths: [] });
			}

			fs.writeFileSync(filePath, "content");

			await sleep(50);

			expect(onEvent).not.toHaveBeenCalled();
		});

		it("disposes file watchers after created", async () => {
			const host = createDiskBackedLinterHost(integrationRoot);
			const filePath = path.join(integrationRoot, "disposed.txt");
			const onEvent = vi.fn();
			{
				using _ = host.watchFileSync(filePath, onEvent, {
					ignoredPaths: [],
					pollingInterval: 10,
				});
				await sleep(50);
				fs.writeFileSync(filePath, "first");
				await vi.waitFor(() => {
					expect(onEvent).toHaveBeenCalledWith("created");
				});
			}
			onEvent.mockClear();

			fs.writeFileSync(filePath, "second");
			await sleep(50);

			expect(onEvent).not.toHaveBeenCalled();
		});

		it("disposes file watchers after deleted", async () => {
			const host = createDiskBackedLinterHost(integrationRoot);
			const filePath = path.join(integrationRoot, "disposed.txt");
			const onEvent = vi.fn();
			fs.writeFileSync(filePath, "first");
			{
				using _ = host.watchFileSync(filePath, onEvent, {
					ignoredPaths: [],
					pollingInterval: 10,
				});
				await sleep(50);
				fs.rmSync(filePath);
				await vi.waitFor(() => {
					expect(onEvent).toHaveBeenCalledWith("deleted");
				});
			}
			onEvent.mockClear();

			fs.writeFileSync(filePath, "second");
			await sleep(50);

			expect(onEvent).not.toHaveBeenCalled();
		});

		it("ignores other files", async () => {
			const host = createDiskBackedLinterHost(integrationRoot);
			const targetPath = path.join(integrationRoot, "target.txt");
			const otherPath = path.join(integrationRoot, "other.txt");
			const onEvent = vi.fn();
			using _ = host.watchFileSync(targetPath, onEvent, {
				ignoredPaths: [],
				pollingInterval: 10,
			});

			await sleep(50);

			fs.writeFileSync(otherPath, "content");

			await sleep(50);

			expect(onEvent).not.toHaveBeenCalledWith();
		});

		it("watches directory", async () => {
			const host = createDiskBackedLinterHost(integrationRoot);
			const dirPath = path.join(integrationRoot, "directory");
			const onEvent = vi.fn();
			fs.mkdirSync(dirPath, { recursive: true });
			using _ = host.watchFileSync(dirPath, onEvent, {
				ignoredPaths: [],
				pollingInterval: 10,
			});

			await sleep(50);

			fs.rmSync(dirPath, { force: true, recursive: true });
			await vi.waitFor(() => {
				expect(onEvent).toHaveBeenCalledWith("deleted");
			});
			onEvent.mockClear();

			fs.mkdirSync(dirPath, { recursive: true });
			await vi.waitFor(() => {
				expect(onEvent).toHaveBeenCalledWith("created");
			});
		});

		it("does not report child file changes when watches directory", async () => {
			const host = createDiskBackedLinterHost(integrationRoot);
			const dirPath = path.join(integrationRoot, "directory");
			const filePath = path.join(dirPath, "file.txt");
			const onEvent = vi.fn();
			fs.mkdirSync(dirPath, { recursive: true });
			using _ = host.watchFileSync(dirPath, onEvent, {
				ignoredPaths: [],
				pollingInterval: 10,
			});

			await sleep(50);

			fs.writeFileSync(filePath, "content");
			await sleep(50);

			expect(onEvent).not.toHaveBeenCalled();
		});
	});

	describe("watchDirectorySync", () => {
		// macOS starts directory watchers asynchronously and drops writes made before they are ready.
		async function waitForWatcherReady(
			directoryPath: string,
			onEvent: Mock,
		): Promise<void> {
			const readyPath = path.join(directoryPath, "watcher-ready.txt");
			await vi.waitFor(() => {
				fs.writeFileSync(readyPath, "");
				expect(onEvent).toHaveBeenCalledWith(normalizePath(readyPath));
			});
			onEvent.mockClear();
		}

		it.skipIf(process.platform !== "linux" || process.getuid?.() === 0)(
			"watches directories containing unreadable ignored subtrees",
			async () => {
				const host = createDiskBackedLinterHost(integrationRoot);
				const ignoredPath = path.join(integrationRoot, "node_modules");
				fs.mkdirSync(ignoredPath);
				fs.chmodSync(ignoredPath, 0);

				try {
					const onEvent = vi.fn();
					using _ = host.watchDirectorySync(integrationRoot, onEvent, {
						ignoredPaths: ["/node_modules"],
						recursive: true,
					});
					const filePath = path.join(integrationRoot, "file.ts");
					fs.writeFileSync(filePath, "content");

					await vi.waitFor(() => {
						expect(onEvent).toHaveBeenCalledWith(normalizePath(filePath));
					});
				} finally {
					fs.chmodSync(ignoredPath, 0o755);
				}
			},
		);

		it("watches directories non-recursively", async () => {
			const host = createDiskBackedLinterHost(integrationRoot);
			const directoryPath = path.join(integrationRoot, "dir");
			const nestedPath = path.join(directoryPath, "nested");
			fs.mkdirSync(nestedPath, { recursive: true });

			const onEvent = vi.fn();
			using _ = host.watchDirectorySync(directoryPath, onEvent, {
				ignoredPaths: [],
				recursive: false,
			});

			await waitForWatcherReady(directoryPath, onEvent);

			const nestedFile = path.join(nestedPath, "nested.txt");
			const directFile = path.join(directoryPath, "direct.txt");
			fs.writeFileSync(nestedFile, "nested");
			fs.writeFileSync(directFile, "direct");

			const normalizedDirect = normalizePath(directFile);

			await vi.waitFor(() => {
				expect(onEvent).toHaveBeenCalledWith(normalizedDirect);
			});
		});

		it("watches directories recursively", async () => {
			const host = createDiskBackedLinterHost(integrationRoot);
			const directoryPath = path.join(integrationRoot, "dir");
			const nestedPath = path.join(directoryPath, "nested");
			fs.mkdirSync(nestedPath, { recursive: true });
			fs.writeFileSync(path.join(directoryPath, "existing.txt"), "content");
			const onEvent = vi.fn();
			using _ = host.watchDirectorySync(directoryPath, onEvent, {
				ignoredPaths: [],
				recursive: true,
			});

			await waitForWatcherReady(directoryPath, onEvent);

			const nestedFile = path.join(nestedPath, "nested.txt");
			fs.writeFileSync(nestedFile, "nested");

			const normalizedNested = normalizePath(nestedFile);

			await vi.waitFor(() => {
				expect(onEvent).toHaveBeenCalledWith(normalizedNested);
			});
		});

		it("ignores .git directories within watched paths", async () => {
			const host = createDiskBackedLinterHost(integrationRoot);
			const baseDir = path.join(integrationRoot, "base-git");
			fs.mkdirSync(baseDir, { recursive: true });
			const onEvent = vi.fn();
			using _ = host.watchDirectorySync(baseDir, onEvent, {
				ignoredPaths: ["/.git"],
				recursive: true,
			});

			await waitForWatcherReady(baseDir, onEvent);

			fs.mkdirSync(path.join(baseDir, ".git"), { recursive: true });
			fs.writeFileSync(path.join(baseDir, ".git", "config"), "content");
			fs.writeFileSync(path.join(baseDir, "src.txt"), "content");

			const normalizedFile = normalizePath(path.join(baseDir, "src.txt"));

			await vi.waitFor(() => {
				expect(onEvent).toHaveBeenCalledWith(normalizedFile);
			});
			expect(onEvent).not.toHaveBeenCalledWith(
				normalizePath(path.join(baseDir, ".git")),
			);
		});

		it("ignores node_modules directories within watched paths", async () => {
			const host = createDiskBackedLinterHost(integrationRoot);
			const baseDir = path.join(integrationRoot, "base-node-modules");
			fs.mkdirSync(baseDir, { recursive: true });
			const onEvent = vi.fn();
			using _ = host.watchDirectorySync(baseDir, onEvent, {
				ignoredPaths: ["/node_modules"],
				recursive: true,
			});

			await waitForWatcherReady(baseDir, onEvent);

			fs.mkdirSync(path.join(baseDir, "node_modules", "pkg"), {
				recursive: true,
			});
			fs.writeFileSync(
				path.join(baseDir, "node_modules", "pkg", "index.js"),
				"content",
			);
			fs.writeFileSync(path.join(baseDir, "src.txt"), "content");

			const normalizedFile = normalizePath(path.join(baseDir, "src.txt"));

			await vi.waitFor(() => {
				expect(onEvent).toHaveBeenCalledWith(normalizedFile);
			});
			expect(onEvent).not.toHaveBeenCalledWith(
				normalizePath(path.join(baseDir, "node_modules")),
			);
		});

		it("matches ignored directory segments at any depth without matching lookalikes", async () => {
			const host = createDiskBackedLinterHost(integrationRoot);
			const ignoredFiles = ["tests/file.ts", "nested/tests/file.ts"].map(
				(filePath) => normalizePath(path.join(integrationRoot, filePath)),
			);
			const visibleFiles = ["mytests/file.ts", "tests-extra/file.ts"].map(
				(filePath) => normalizePath(path.join(integrationRoot, filePath)),
			);
			for (const filePath of [...ignoredFiles, ...visibleFiles]) {
				fs.mkdirSync(path.dirname(filePath), { recursive: true });
			}
			const onEvent = vi.fn();
			using _ = host.watchDirectorySync(integrationRoot, onEvent, {
				ignoredPaths: ["/tests"],
				recursive: true,
			});

			await waitForWatcherReady(integrationRoot, onEvent);

			for (const filePath of [...ignoredFiles, ...visibleFiles]) {
				fs.writeFileSync(filePath, "content");
			}

			await vi.waitFor(() => {
				for (const filePath of visibleFiles) {
					expect(onEvent).toHaveBeenCalledWith(filePath);
				}
			});
			await sleep(50);
			for (const filePath of ignoredFiles) {
				expect(onEvent).not.toHaveBeenCalledWith(filePath);
			}
		});

		it("does not ignore lookalike names such as .gitignore", async () => {
			const host = createDiskBackedLinterHost(integrationRoot);
			const baseDir = path.join(integrationRoot, "lookalike");
			fs.mkdirSync(baseDir, { recursive: true });
			const onEvent = vi.fn();
			using _ = host.watchDirectorySync(baseDir, onEvent, {
				ignoredPaths: ["/.git"],
				recursive: true,
			});

			await waitForWatcherReady(baseDir, onEvent);

			const filePath = path.join(baseDir, ".gitignore");
			fs.writeFileSync(filePath, "content");

			const normalizedFile = normalizePath(filePath);
			await vi.waitFor(() => {
				expect(onEvent).toHaveBeenCalledWith(normalizedFile);
			});
		});

		it("emits when watching directory is created", async () => {
			const host = createDiskBackedLinterHost(integrationRoot);
			const directoryPath = path.join(integrationRoot, "recreate-dir");
			const normalizedDirectory = normalizePath(directoryPath);
			const onEvent = vi.fn();
			using _ = host.watchDirectorySync(directoryPath, onEvent, {
				ignoredPaths: [],
				pollingInterval: 10,
				recursive: false,
			});

			await sleep(50);

			fs.mkdirSync(directoryPath, { recursive: true });

			await vi.waitFor(() => {
				expect(onEvent).toHaveBeenCalledWith(normalizedDirectory);
			});
		});

		it("emits when watching directory is deleted", async () => {
			const host = createDiskBackedLinterHost(integrationRoot);
			const directoryPath = path.join(integrationRoot, "recreate-dir");
			const normalizedDirectory = normalizePath(directoryPath);
			const onEvent = vi.fn();
			fs.mkdirSync(directoryPath, { recursive: true });

			using _ = host.watchDirectorySync(directoryPath, onEvent, {
				ignoredPaths: [],
				pollingInterval: 10,
				recursive: false,
			});

			await waitForWatcherReady(directoryPath, onEvent);

			fs.rmSync(directoryPath, { force: true, recursive: true });

			await vi.waitFor(() => {
				expect(onEvent).toHaveBeenCalledWith(normalizedDirectory);
			});
		});

		it("don't reattach watchers on child deletion", async () => {
			const host = createDiskBackedLinterHost(integrationRoot);
			const directoryPath = path.join(integrationRoot, "recreate-dir");
			const onEvent = vi.fn();
			fs.mkdirSync(directoryPath, { recursive: true });

			const firstFile = path.join(directoryPath, "first.txt");
			fs.writeFileSync(firstFile, "first");
			const normalizedFirst = normalizePath(firstFile);
			const secondFile = path.join(directoryPath, "second.txt");
			fs.writeFileSync(secondFile, "second");
			const normalizedSecond = normalizePath(secondFile);

			using _ = host.watchDirectorySync(directoryPath, onEvent, {
				ignoredPaths: [],
				pollingInterval: 10,
				recursive: false,
			});

			await waitForWatcherReady(directoryPath, onEvent);

			fs.rmSync(firstFile);
			await vi.waitFor(() => {
				expect(onEvent).toHaveBeenCalledWith(normalizedFirst);
			});
			onEvent.mockClear();

			fs.rmSync(secondFile);
			await vi.waitFor(() => {
				expect(onEvent).toHaveBeenCalledWith(normalizedSecond);
			});
			onEvent.mockClear();
		});

		it.each([{ recursive: false }, { recursive: true }])(
			"reattaches watchers when the watched root has an ignored name (recursive: $recursive)",
			async ({ recursive }) => {
				const host = createDiskBackedLinterHost(integrationRoot);
				const directoryPath = path.join(integrationRoot, "node_modules");
				const onEvent = vi.fn();
				fs.mkdirSync(directoryPath, { recursive: true });
				using _ = host.watchDirectorySync(directoryPath, onEvent, {
					ignoredPaths: ["/node_modules"],
					pollingInterval: 10,
					recursive,
				});

				await waitForWatcherReady(directoryPath, onEvent);

				const firstFile = path.join(directoryPath, "first.txt");
				fs.writeFileSync(firstFile, "first");

				const normalizedFirst = normalizePath(firstFile);

				await vi.waitFor(() => {
					expect(onEvent).toHaveBeenCalledWith(normalizedFirst);
				});
				onEvent.mockClear();

				fs.rmSync(directoryPath, { force: true, recursive: true });

				const normalizedDirectory = normalizePath(directoryPath);
				await vi.waitFor(() => {
					expect(onEvent).toHaveBeenCalledWith(normalizedDirectory);
				});
				onEvent.mockClear();

				fs.mkdirSync(directoryPath, { recursive: true });
				await vi.waitFor(() => {
					expect(onEvent).toHaveBeenCalledWith(normalizedDirectory);
				});
				await waitForWatcherReady(directoryPath, onEvent);

				const secondFile = path.join(directoryPath, "second.txt");
				fs.writeFileSync(secondFile, "second");

				const normalizedSecond = normalizePath(secondFile);
				await vi.waitFor(() => {
					expect(onEvent).toHaveBeenCalledWith(normalizedSecond);
				});
			},
		);

		it("correctly reports when dir and its child have the same name", async () => {
			const host = createDiskBackedLinterHost(integrationRoot);
			const directoryPath = normalizePath(path.join(integrationRoot, "dir"));
			const subdirectoryPath = normalizePath(path.join(directoryPath, "dir"));
			const onEvent = vi.fn();
			using _ = host.watchDirectorySync(directoryPath, onEvent, {
				ignoredPaths: [],
				pollingInterval: 10,
				recursive: false,
			});

			await sleep(50);

			fs.mkdirSync(directoryPath, { recursive: true });
			await vi.waitFor(() => {
				expect(onEvent).toHaveBeenCalledWith(directoryPath);
			});
			await waitForWatcherReady(directoryPath, onEvent);

			fs.mkdirSync(subdirectoryPath, { recursive: true });
			await vi.waitFor(() => {
				expect(onEvent).toHaveBeenCalledWith(subdirectoryPath);
			});
			onEvent.mockClear();

			fs.rmSync(subdirectoryPath, { force: true, recursive: true });
			await vi.waitFor(() => {
				expect(onEvent).toHaveBeenCalledWith(subdirectoryPath);
			});
			onEvent.mockClear();

			fs.rmSync(directoryPath, { force: true, recursive: true });
			await vi.waitFor(() => {
				expect(onEvent).toHaveBeenCalledWith(directoryPath);
			});
			onEvent.mockClear();

			fs.mkdirSync(subdirectoryPath, { recursive: true });
			await vi.waitFor(() => {
				expect(onEvent).toHaveBeenCalledWith(directoryPath);
			});
			await waitForWatcherReady(directoryPath, onEvent);

			fs.rmSync(directoryPath, { recursive: true });
			await vi.waitFor(() => {
				expect(onEvent).toHaveBeenCalledWith(directoryPath);
			});
			onEvent.mockClear();
		});
	});

	describe("shared watchers", () => {
		afterEach(() => {
			vi.restoreAllMocks();
		});

		it("opens one native watcher for file watchers of the same path", async () => {
			const host = createDiskBackedLinterHost(integrationRoot);
			const filePath = normalizePath(path.join(integrationRoot, "shared.txt"));
			fs.writeFileSync(filePath, "first");
			const watch = vi.spyOn(fs, "watch");
			const first = vi.fn();
			const second = vi.fn();
			using _first = host.watchFileSync(filePath, first, { ignoredPaths: [] });
			using _second = host.watchFileSync(filePath, second, {
				ignoredPaths: [],
			});

			await sleep(50);
			fs.writeFileSync(filePath, "second");

			await vi.waitFor(() => {
				expect(first).toHaveBeenCalledWith("changed");
				expect(second).toHaveBeenCalledWith("changed");
			});
			expect(watch).toHaveBeenCalledOnce();
		});

		it("keeps reporting to a callback registered twice after one is disposed", async () => {
			const host = createDiskBackedLinterHost(integrationRoot);
			const filePath = normalizePath(path.join(integrationRoot, "shared.txt"));
			fs.writeFileSync(filePath, "first");
			const onEvent = vi.fn();
			using _ = host.watchFileSync(filePath, onEvent, { ignoredPaths: [] });
			{
				using _disposed = host.watchFileSync(filePath, onEvent, {
					ignoredPaths: [],
				});
			}

			await sleep(50);
			fs.writeFileSync(filePath, "second");

			await vi.waitFor(() => {
				expect(onEvent).toHaveBeenCalledWith("changed");
			});
		});

		it("does not warn about too many listeners when many watchers share a missing path", () => {
			const host = createDiskBackedLinterHost(integrationRoot);
			const filePath = normalizePath(path.join(integrationRoot, "missing.txt"));
			const emitWarning = vi.spyOn(process, "emitWarning");

			const subscriptions = Array.from({ length: 11 }, () =>
				host.watchFileSync(filePath, vi.fn(), { ignoredPaths: [] }),
			);
			for (const subscription of subscriptions) {
				subscription[Symbol.dispose]();
			}

			expect(emitWarning).not.toHaveBeenCalledWith(
				expect.objectContaining({ name: "MaxListenersExceededWarning" }),
			);
		});

		it("opens one native watcher per distinct set of directory options", () => {
			const host = createDiskBackedLinterHost(integrationRoot);
			const watch = vi.spyOn(fs, "watch");
			const recursiveOptions = { ignoredPaths: [], recursive: true };

			using _first = host.watchDirectorySync(
				integrationRoot,
				vi.fn(),
				recursiveOptions,
			);
			using _second = host.watchDirectorySync(
				integrationRoot,
				vi.fn(),
				recursiveOptions,
			);
			using _nonRecursive = host.watchDirectorySync(integrationRoot, vi.fn(), {
				ignoredPaths: [],
				recursive: false,
			});

			// On Linux, Node implements recursive fs.watch by calling fs.watch per entry.
			const hostWatchCalls = watch.mock.calls.filter(
				([, options]) => typeof options === "object" && "recursive" in options,
			);
			expect(hostWatchCalls).toHaveLength(2);
		});

		it("does not report to a watcher disposed by an earlier watcher's callback", async () => {
			const host = createDiskBackedLinterHost(integrationRoot);
			const filePath = normalizePath(path.join(integrationRoot, "shared.txt"));
			fs.writeFileSync(filePath, "first");
			const subscriptions: Disposable[] = [];
			const first = vi.fn(() => {
				subscriptions[1]?.[Symbol.dispose]();
			});
			const second = vi.fn();
			subscriptions.push(
				host.watchFileSync(filePath, first, { ignoredPaths: [] }),
				host.watchFileSync(filePath, second, { ignoredPaths: [] }),
			);

			try {
				await sleep(50);
				fs.writeFileSync(filePath, "second");

				await vi.waitFor(() => {
					expect(first).toHaveBeenCalled();
				});
				expect(second).not.toHaveBeenCalled();
			} finally {
				subscriptions[0]?.[Symbol.dispose]();
			}
		});

		it("closes a shared native watcher after its last watcher is disposed", () => {
			const host = createDiskBackedLinterHost(integrationRoot);
			const filePath = normalizePath(path.join(integrationRoot, "shared.txt"));
			fs.writeFileSync(filePath, "first");
			const watch = vi.spyOn(fs, "watch");
			const first = host.watchFileSync(filePath, vi.fn(), {
				ignoredPaths: [],
			});
			const second = host.watchFileSync(filePath, vi.fn(), {
				ignoredPaths: [],
			});
			const close = vi.spyOn(watch.mock.results[0]?.value, "close");

			first[Symbol.dispose]();
			expect(close).not.toHaveBeenCalled();

			second[Symbol.dispose]();
			expect(close).toHaveBeenCalledOnce();
		});
	});

	describe("glob", () => {
		it("returns paths relative to options.cwd", async () => {
			const host = createDiskBackedLinterHost(integrationRoot);
			fs.mkdirSync(path.join(integrationRoot, "src"), { recursive: true });
			fs.writeFileSync(path.join(integrationRoot, "src", "file.ts"), "");

			const matches = await host.glob(["**/*.ts"], {
				cwd: integrationRoot,
				exclude: [],
			});

			expect(matches).toEqual(["src/file.ts"]);
		});

		it("matches dotfiles and dot-directories", async () => {
			const host = createDiskBackedLinterHost(integrationRoot);
			fs.mkdirSync(path.join(integrationRoot, ".github"), { recursive: true });
			fs.mkdirSync(path.join(integrationRoot, ".changeset"), {
				recursive: true,
			});
			fs.writeFileSync(path.join(integrationRoot, ".github", "foo.md"), "");
			fs.writeFileSync(path.join(integrationRoot, ".changeset", "a.md"), "");

			const matches = await host.glob(["**/*.md"], {
				cwd: integrationRoot,
				exclude: [],
			});

			expect(matches).toContain(".github/foo.md");
			expect(matches).toContain(".changeset/a.md");
		});

		it("honors exclude patterns", async () => {
			const host = createDiskBackedLinterHost(integrationRoot);
			fs.writeFileSync(path.join(integrationRoot, "keep.ts"), "");
			fs.writeFileSync(path.join(integrationRoot, "drop.ts"), "");

			const matches = await host.glob(["**/*.ts"], {
				cwd: integrationRoot,
				exclude: ["drop.ts"],
			});

			expect(matches).toEqual(["keep.ts"]);
		});

		it("prunes commonly-ignored directories when passed as exclude", async () => {
			const host = createDiskBackedLinterHost(integrationRoot);
			fs.mkdirSync(path.join(integrationRoot, "node_modules", "pkg"), {
				recursive: true,
			});
			fs.mkdirSync(path.join(integrationRoot, ".git"), { recursive: true });
			fs.writeFileSync(
				path.join(integrationRoot, "node_modules", "pkg", "index.ts"),
				"",
			);
			fs.writeFileSync(path.join(integrationRoot, ".git", "config"), "");
			fs.writeFileSync(path.join(integrationRoot, "src.ts"), "");

			const matches = await host.glob(["**/*"], {
				cwd: integrationRoot,
				exclude: commonlyIgnoredGlobs,
			});

			expect(matches).toContain("src.ts");
			expect(matches.some((p) => p.startsWith("node_modules/"))).toBe(false);
			expect(matches.some((p) => p.startsWith(".git/"))).toBe(false);
		});
	});
});
