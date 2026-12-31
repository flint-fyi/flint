import { describe, expect, it, vi } from "vitest";

import { createVFSLinterHost } from "./createVFSLinterHost.ts";

describe(createVFSLinterHost, () => {
	it("normalizes cwd", () => {
		const host = createVFSLinterHost({
			caseSensitive: true,
			cwd: "/root/../root2/",
		});

		expect(host.getCurrentDirectory()).toEqual("/root2");
		expect(host.isCaseSensitiveFS()).toEqual(true);
	});

	it("normalizes cwd without lowercasing", () => {
		const host = createVFSLinterHost({
			caseSensitive: false,
			cwd: "C:\\HELLO\\world\\",
		});

		expect(host.getCurrentDirectory()).toEqual("C:/HELLO/world");
		expect(host.isCaseSensitiveFS()).toEqual(false);
	});

	it("handles case-insensitive operations", () => {
		const baseHost = createVFSLinterHost({
			caseSensitive: false,
			cwd: "/root",
		});
		const host = createVFSLinterHost({ baseHost });

		host.vfsUpsertFile("/root/file.ts", "fake content");
		host.vfsUpsertFile("/root/FILE.ts", "real content");
		host.vfsUpsertFile("/root/otheR-File.ts", "other content");

		expect(host.readFileSync("/root/file.ts")).toEqual("real content");
		expect(host.readFileSync("/root/OTHER-file.ts")).toEqual("other content");
	});

	it("inherits cwd and case sensitivity from base host", () => {
		const baseHost = createVFSLinterHost({
			caseSensitive: true,
			cwd: "/root",
		});
		const host = createVFSLinterHost({ baseHost });

		expect(host.getCurrentDirectory()).toEqual("/root");
		expect(host.isCaseSensitiveFS()).toEqual(true);
	});

	it("normalizes a cwd that overrides the base host's directory", () => {
		const baseHost = createVFSLinterHost({
			caseSensitive: false,
			cwd: "C:/Root",
		});
		const host = createVFSLinterHost({
			baseHost,
			cwd: "C:\\Root\\src\\..\\Packages\\",
		});

		expect(host.getCurrentDirectory()).toBe("C:/Root/Packages");
	});

	it("does not find repository roots", () => {
		const host = createVFSLinterHost({ caseSensitive: true, cwd: "/root" });

		expect(host.getRepositoryRoot()).toBeUndefined();
	});

	describe("file touch times", () => {
		it("returns undefined for missing files with or without a base host", async () => {
			const baseHost = createVFSLinterHost({
				caseSensitive: true,
				cwd: "/root",
			});
			const host = createVFSLinterHost({ baseHost });

			expect(
				await baseHost.getFileTouchTime("/root/missing.ts"),
			).toBeUndefined();
			expect(baseHost.getFileTouchTimeSync("/root/missing.ts")).toBeUndefined();
			expect(await host.getFileTouchTime("/root/missing.ts")).toBeUndefined();
			expect(host.getFileTouchTimeSync("/root/missing.ts")).toBeUndefined();
		});

		it("inherits timestamps using the matching base-host method", async () => {
			const baseHost = createVFSLinterHost({
				caseSensitive: true,
				cwd: "/root",
			});
			const host = createVFSLinterHost({ baseHost });
			baseHost.vfsUpsertFile("/root/file.ts", "base content");
			const touchTime = baseHost.getFileTouchTimeSync("/root/file.ts");
			const asynchronousLookup = vi.spyOn(baseHost, "getFileTouchTime");
			const synchronousLookup = vi.spyOn(baseHost, "getFileTouchTimeSync");

			expect(await host.getFileTouchTime("/root/file.ts")).toBe(touchTime);
			expect(asynchronousLookup).toHaveBeenCalledWith("/root/file.ts");
			expect(synchronousLookup).not.toHaveBeenCalled();
			expect(host.getFileTouchTimeSync("/root/file.ts")).toBe(touchTime);
			expect(synchronousLookup).toHaveBeenCalledWith("/root/file.ts");
		});

		it.each([true, false])(
			"prefers overlay timestamps and reveals base timestamps after deletion (caseSensitive: %s)",
			async (caseSensitive) => {
				const baseHost = createVFSLinterHost({ caseSensitive, cwd: "/root" });
				const host = createVFSLinterHost({ baseHost });
				baseHost.vfsUpsertFile("/root/file.ts", "base content");
				const baseTouchTime = baseHost.getFileTouchTimeSync("/root/file.ts");
				using now = vi.spyOn(Date, "now").mockReturnValue(0);
				host.vfsUpsertFile("/root/file.ts", "overlay content");
				const filePath = caseSensitive ? "/root/file.ts" : "/ROOT/FILE.ts";
				const asynchronousLookup = vi.spyOn(baseHost, "getFileTouchTime");
				const synchronousLookup = vi.spyOn(baseHost, "getFileTouchTimeSync");

				expect(now).toHaveBeenCalled();
				expect(await host.getFileTouchTime(filePath)).toBe(0);
				expect(host.getFileTouchTimeSync(filePath)).toBe(0);
				expect(asynchronousLookup).not.toHaveBeenCalled();
				expect(synchronousLookup).not.toHaveBeenCalled();

				host.vfsDeleteFile(filePath);

				expect(await host.getFileTouchTime(filePath)).toBe(baseTouchTime);
				expect(host.getFileTouchTimeSync(filePath)).toBe(baseTouchTime);
			},
		);
	});

	describe("stat", () => {
		it("existing file", () => {
			const host = createVFSLinterHost({ caseSensitive: true, cwd: "/root" });

			host.vfsUpsertFile("/root/file.ts", "content");
			host.vfsUpsertFile("/root/nested/file.ts", "content");

			expect(host.fileTypeSync("/root/file.ts")).toEqual("file");
			expect(host.fileTypeSync("/root/nested/file.ts")).toEqual("file");
		});

		it("existing directory", () => {
			const host = createVFSLinterHost({ caseSensitive: true, cwd: "/root" });

			host.vfsUpsertFile("/root/nested/file.ts", "content");

			expect(host.fileTypeSync("/root/nested")).toEqual("directory");
		});

		it("non-existent file", () => {
			const host = createVFSLinterHost({ caseSensitive: true, cwd: "/root" });

			expect(host.fileTypeSync("/root/missing")).toBeUndefined();
		});

		it("propagates to base host", () => {
			const baseHost = createVFSLinterHost({
				caseSensitive: true,
				cwd: "/root",
			});
			const host = createVFSLinterHost({ baseHost });

			baseHost.vfsUpsertFile("/root/file.ts", "content");

			expect(host.fileTypeSync("/root/file.ts")).toEqual("file");
		});

		it("prefers overlay file over base dir", () => {
			const baseHost = createVFSLinterHost({
				caseSensitive: true,
				cwd: "/root",
			});
			const host = createVFSLinterHost({ baseHost });

			baseHost.vfsUpsertFile("/root/file.ts/file.ts", "content");
			host.vfsUpsertFile("/root/file.ts", "content");

			expect(host.fileTypeSync("/root/file.ts")).toEqual("file");
		});

		it("prefers overlay dir over base file", () => {
			const baseHost = createVFSLinterHost({
				caseSensitive: true,
				cwd: "/root",
			});
			const host = createVFSLinterHost({ baseHost });

			baseHost.vfsUpsertFile("/root/file.ts", "content");
			host.vfsUpsertFile("/root/file.ts/file.ts", "content");

			expect(host.fileTypeSync("/root/file.ts")).toEqual("directory");
		});
	});

	describe("readFile", () => {
		it("returns undefined when reading a missing file", () => {
			const host = createVFSLinterHost({ caseSensitive: true, cwd: "/root" });

			expect(host.readFileSync("/root/missing.txt")).toBeUndefined();
		});

		it("reads existing file", () => {
			const host = createVFSLinterHost({ caseSensitive: true, cwd: "/root" });
			host.vfsUpsertFile("/root/file.ts", "content");

			expect(host.readFileSync("/root/file.ts")).toEqual("content");
		});

		it("propagates to base host", () => {
			const baseHost = createVFSLinterHost({
				caseSensitive: true,
				cwd: "/root",
			});
			baseHost.vfsUpsertFile("/root/base.txt", "base");

			const host = createVFSLinterHost({ baseHost });

			expect(host.readFileSync("/root/base.txt")).toEqual("base");
		});

		it("prefers overlay over base", () => {
			const baseHost = createVFSLinterHost({
				caseSensitive: true,
				cwd: "/root",
			});
			baseHost.vfsUpsertFile("/root/file.txt", "base");

			const host = createVFSLinterHost({ baseHost });
			host.vfsUpsertFile("/root/file.txt", "vfs");

			expect(host.readFileSync("/root/file.txt")).toEqual("vfs");
		});

		it("returns undefined when the base host cannot access a file", () => {
			const baseHost = createVFSLinterHost({
				caseSensitive: true,
				cwd: "/root",
			});
			vi.spyOn(baseHost, "fileTypeSync").mockImplementation(() => {
				throw new Error("EACCES: permission denied");
			});

			const host = createVFSLinterHost({ baseHost });

			expect(host.readFileSync("/root/file.txt")).toBeUndefined();
		});

		it("returns undefined when reading directory", () => {
			const host = createVFSLinterHost({ caseSensitive: true, cwd: "/root" });
			host.vfsUpsertFile("/root/nested/file.txt", "vfs");

			expect(host.readFileSync("/root/nested")).toBeUndefined();
		});
	});

	describe("readDirectory", () => {
		it.each([false, true])(
			"merges differently cased entries with caseSensitive=%s",
			(caseSensitive) => {
				const baseHost = createVFSLinterHost({ caseSensitive, cwd: "/root" });
				baseHost.vfsUpsertFile("/root/file.ts", "base");
				baseHost.vfsUpsertFile("/root/sub/base.ts", "base");
				const host = createVFSLinterHost({ baseHost });
				host.vfsUpsertFile("/root/File.ts", "overlay");
				host.vfsUpsertFile("/root/Sub/first.ts", "overlay");
				host.vfsUpsertFile("/root/sub/second.ts", "overlay");

				expect(host.readDirectorySync("/root")).toEqual([
					{ name: "File.ts", type: "file" },
					{ name: "Sub", type: "directory" },
					...(caseSensitive
						? [
								{ name: "sub", type: "directory" },
								{ name: "file.ts", type: "file" },
							]
						: []),
				]);
				expect(host.readFileSync("/root/file.ts")).toBe(
					caseSensitive ? "base" : "overlay",
				);
			},
		);

		it("skips non-matching files when reading a directory", () => {
			const host = createVFSLinterHost({ caseSensitive: true, cwd: "/root" });
			host.vfsUpsertFile("/root/other/file.txt", "content");

			expect(host.readDirectorySync("/root/dir")).toEqual([]);
		});

		it("returns nothing when reading file", () => {
			const host = createVFSLinterHost({ caseSensitive: true, cwd: "/root" });
			host.vfsUpsertFile("/root/file.txt", "content");

			expect(host.readDirectorySync("/root/file.txt")).toEqual([]);
		});

		it("lists files", () => {
			const host = createVFSLinterHost({ caseSensitive: true, cwd: "/root" });
			host.vfsUpsertFile("/root/file.txt", "content");
			host.vfsUpsertFile("/root/sub/file.txt", "content");

			expect(host.readDirectorySync("/root")).toEqual([
				{
					name: "file.txt",
					type: "file",
				},
				{
					name: "sub",
					type: "directory",
				},
			]);
		});

		it("filters out duplicates", () => {
			const baseHost = createVFSLinterHost({
				caseSensitive: true,
				cwd: "/root",
			});
			baseHost.vfsUpsertFile("/root/file.txt", "base");
			baseHost.vfsUpsertFile("/root/sub/file.txt", "base");

			const host = createVFSLinterHost({ baseHost });
			host.vfsUpsertFile("/root/file.txt", "vfs");
			host.vfsUpsertFile("/root/sub/file.txt", "vfs");

			const entries = host.readDirectorySync("/root");

			expect(entries).toEqual([
				{
					name: "file.txt",
					type: "file",
				},
				{
					name: "sub",
					type: "directory",
				},
			]);
		});

		it("propagates from base", () => {
			const baseHost = createVFSLinterHost({
				caseSensitive: true,
				cwd: "/root",
			});
			baseHost.vfsUpsertFile("/root/base.txt", "base");
			baseHost.vfsUpsertFile("/root/base-sub/file.txt", "base");

			const host = createVFSLinterHost({ baseHost });
			host.vfsUpsertFile("/root/vfs.txt", "vfs");
			host.vfsUpsertFile("/root/vfs-sub/file.txt", "vfs");

			const entries = host.readDirectorySync("/root");

			expect(entries).toEqual([
				{
					name: "vfs.txt",
					type: "file",
				},
				{
					name: "vfs-sub",
					type: "directory",
				},
				{
					name: "base.txt",
					type: "file",
				},
				{
					name: "base-sub",
					type: "directory",
				},
			]);
		});

		it("prefers overlay file over base dir", () => {
			const baseHost = createVFSLinterHost({
				caseSensitive: true,
				cwd: "/root",
			});
			baseHost.vfsUpsertFile("/root/file.txt/file.txt", "base");

			const host = createVFSLinterHost({ baseHost });
			host.vfsUpsertFile("/root/file.txt", "vfs");

			const entries = host.readDirectorySync("/root");

			expect(entries).toEqual([
				{
					name: "file.txt",
					type: "file",
				},
			]);
		});

		it("prefers overlay dir over base file", () => {
			const baseHost = createVFSLinterHost({
				caseSensitive: true,
				cwd: "/root",
			});
			baseHost.vfsUpsertFile("/root/file.txt", "base");

			const host = createVFSLinterHost({ baseHost });
			host.vfsUpsertFile("/root/file.txt/file.txt", "host");

			const entries = host.readDirectorySync("/root");

			expect(entries).toEqual([
				{
					name: "file.txt",
					type: "directory",
				},
			]);
		});
	});

	describe("vfsUpsertFile", () => {
		it("creates file", () => {
			const host = createVFSLinterHost({ caseSensitive: true, cwd: "/root" });

			expect(host.vfsListFiles()).toEqual(new Map());

			host.vfsUpsertFile("/root/file.txt", "content");

			expect(host.vfsListFiles()).toEqual(
				new Map([["/root/file.txt", "content"]]),
			);
		});

		it("updates file", () => {
			const host = createVFSLinterHost({ caseSensitive: true, cwd: "/root" });

			expect(host.vfsListFiles()).toEqual(new Map());

			host.vfsUpsertFile("/root/file.txt", "content");
			host.vfsUpsertFile("/root/file.txt", "new content");

			expect(host.vfsListFiles()).toEqual(
				new Map([["/root/file.txt", "new content"]]),
			);
		});
	});

	describe("vfsDeleteFile", () => {
		it("deletes file", () => {
			const host = createVFSLinterHost({ caseSensitive: true, cwd: "/root" });

			expect(host.vfsListFiles()).toEqual(new Map());

			host.vfsUpsertFile("/root/file.txt", "content");
			host.vfsDeleteFile("/root/file.txt");

			expect(host.vfsListFiles()).toEqual(new Map());
		});

		it("does nothing when file does not exist", () => {
			const host = createVFSLinterHost({ caseSensitive: true, cwd: "/root" });

			expect(host.vfsListFiles()).toEqual(new Map());

			host.vfsUpsertFile("/root/file.txt", "content");
			host.vfsDeleteFile("/root/file2.txt");

			expect(host.vfsListFiles()).toEqual(
				new Map([["/root/file.txt", "content"]]),
			);
		});
	});

	describe("watchFileSync", () => {
		it("reports creation", () => {
			const host = createVFSLinterHost({ caseSensitive: true, cwd: "/root" });
			const onEvent = vi.fn();

			using _ = host.watchFileSync("/root/file.txt", onEvent, {
				ignoredPaths: [],
			});

			expect(onEvent).not.toHaveBeenCalled();

			host.vfsUpsertFile("/root/file.txt", "content");

			expect(onEvent).toHaveBeenCalledExactlyOnceWith("created");
		});

		it("reports editing", () => {
			const host = createVFSLinterHost({ caseSensitive: true, cwd: "/root" });
			const onEvent = vi.fn();

			host.vfsUpsertFile("/root/file.txt", "content");
			using _ = host.watchFileSync("/root/file.txt", onEvent, {
				ignoredPaths: [],
			});

			expect(onEvent).not.toHaveBeenCalled();

			host.vfsUpsertFile("/root/file.txt", "new content");

			expect(onEvent).toHaveBeenCalledExactlyOnceWith("changed");
		});

		it("reports deletion", () => {
			const host = createVFSLinterHost({ caseSensitive: true, cwd: "/root" });
			const onEvent = vi.fn();

			host.vfsUpsertFile("/root/file.txt", "content");
			using _ = host.watchFileSync("/root/file.txt", onEvent, {
				ignoredPaths: [],
			});

			expect(onEvent).not.toHaveBeenCalled();

			host.vfsDeleteFile("/root/file.txt");

			expect(onEvent).toHaveBeenCalledExactlyOnceWith("deleted");
		});

		it("disposes onEvent", () => {
			const host = createVFSLinterHost({ caseSensitive: true, cwd: "/root" });
			const onEvent = vi.fn();

			{
				using _ = host.watchFileSync("/root/file.txt", onEvent, {
					ignoredPaths: [],
				});
			}
			host.vfsUpsertFile("/root/file.txt", "content");

			expect(onEvent).not.toHaveBeenCalled();
		});

		it("reports editing when an overlay shadows a base host file", () => {
			const baseHost = createVFSLinterHost({
				caseSensitive: true,
				cwd: "/root",
			});
			const host = createVFSLinterHost({ baseHost });
			const onEvent = vi.fn();

			baseHost.vfsUpsertFile("/root/file.txt", "base content");
			using _ = host.watchFileSync("/root/file.txt", onEvent, {
				ignoredPaths: [],
			});

			host.vfsUpsertFile("/root/file.txt", "overlay content");

			expect(onEvent).toHaveBeenCalledExactlyOnceWith("changed");
		});

		it("reports editing when removing an overlay reveals a base host file", () => {
			const baseHost = createVFSLinterHost({
				caseSensitive: true,
				cwd: "/root",
			});
			const host = createVFSLinterHost({ baseHost });
			const onEvent = vi.fn();

			baseHost.vfsUpsertFile("/root/file.txt", "base content");
			host.vfsUpsertFile("/root/file.txt", "overlay content");
			using _ = host.watchFileSync("/root/file.txt", onEvent, {
				ignoredPaths: [],
			});

			host.vfsDeleteFile("/root/file.txt");

			expect(onEvent).toHaveBeenCalledExactlyOnceWith("changed");
			expect(host.readFileSync("/root/file.txt")).toBe("base content");
		});

		it("propagates base host events", () => {
			const baseHost = createVFSLinterHost({
				caseSensitive: true,
				cwd: "/root",
			});
			const host = createVFSLinterHost({ baseHost });
			const onEvent = vi.fn();

			using _ = host.watchFileSync("/root/file.txt", onEvent, {
				ignoredPaths: [],
			});

			expect(onEvent).not.toHaveBeenCalled();

			baseHost.vfsUpsertFile("/root/file.txt", "content");

			expect(onEvent).toHaveBeenCalledExactlyOnceWith("created");
		});

		it("propagates correct params to base host watcher", () => {
			const baseHost = {
				...createVFSLinterHost({ caseSensitive: true, cwd: "/root" }),
				watchFileSync: vi.fn(() => ({
					[Symbol.dispose]: vi.fn(),
				})),
			};
			const host = createVFSLinterHost({ baseHost });

			using _ = host.watchFileSync("/root/file.txt", vi.fn(), {
				ignoredPaths: [],
				pollingInterval: 555,
			});

			expect(baseHost.watchFileSync).toHaveBeenCalledExactlyOnceWith(
				"/root/file.txt",
				expect.any(Function),
				{
					ignoredPaths: [],
					pollingInterval: 555,
				},
			);
		});

		it("disposes base host watcher", () => {
			const dispose = vi.fn();
			const baseHost = {
				...createVFSLinterHost({ caseSensitive: true, cwd: "/root" }),
				watchFileSync: () => ({ [Symbol.dispose]: dispose }),
			};
			const host = createVFSLinterHost({ baseHost });

			{
				using _ = host.watchFileSync("/root/file.txt", vi.fn(), {
					ignoredPaths: [],
				});

				expect(dispose).not.toHaveBeenCalled();
			}

			expect(dispose).toHaveBeenCalledExactlyOnceWith();
		});
	});

	describe("watchDirectorySync", () => {
		describe("non-recursive", () => {
			it("reports file creation", () => {
				const host = createVFSLinterHost({
					caseSensitive: true,
					cwd: "/root",
				});
				const onEvent = vi.fn();

				using _ = host.watchDirectorySync("/root", onEvent, {
					ignoredPaths: [],
					recursive: false,
				});
				host.vfsUpsertFile("/root/file.txt", "content");

				expect(onEvent).toHaveBeenCalledExactlyOnceWith("/root/file.txt");
			});

			it("reports directory creation", () => {
				const host = createVFSLinterHost({
					caseSensitive: true,
					cwd: "/root",
				});
				const onEvent = vi.fn();

				using _ = host.watchDirectorySync("/root", onEvent, {
					ignoredPaths: [],
					recursive: false,
				});
				host.vfsUpsertFile("/root/dir/file.txt", "content");

				expect(onEvent).toHaveBeenCalledExactlyOnceWith("/root/dir");
			});

			it("reports directory creation 2", () => {
				const host = createVFSLinterHost({
					caseSensitive: true,
					cwd: "/root",
				});
				const onEvent = vi.fn();

				using _ = host.watchDirectorySync("/", onEvent, {
					ignoredPaths: [],
					recursive: false,
				});
				host.vfsUpsertFile("/root/dir/file.txt", "content");

				expect(onEvent).toHaveBeenCalledExactlyOnceWith("/root");
			});

			it("reports file creation win32", () => {
				const host = createVFSLinterHost({
					caseSensitive: false,
					cwd: "C:/",
				});
				const onEvent = vi.fn();

				using _ = host.watchDirectorySync("C:\\", onEvent, {
					ignoredPaths: [],
					recursive: false,
				});
				host.vfsUpsertFile(String.raw`C:\file.txt`, "content");

				expect(onEvent).toHaveBeenCalledExactlyOnceWith("C:/file.txt");
			});

			it("reports file editing", () => {
				const host = createVFSLinterHost({
					caseSensitive: true,
					cwd: "/root",
				});
				const onEvent = vi.fn();

				host.vfsUpsertFile("/root/file.txt", "content");
				using _ = host.watchDirectorySync("/root", onEvent, {
					ignoredPaths: [],
					recursive: false,
				});

				expect(onEvent).not.toHaveBeenCalled();

				host.vfsUpsertFile("/root/file.txt", "new content");

				expect(onEvent).toHaveBeenCalledExactlyOnceWith("/root/file.txt");
			});

			it("reports file deletion", () => {
				const host = createVFSLinterHost({
					caseSensitive: true,
					cwd: "/root",
				});
				const onEvent = vi.fn();

				host.vfsUpsertFile("/root/file.txt", "content");
				using _ = host.watchDirectorySync("/root", onEvent, {
					ignoredPaths: [],
					recursive: false,
				});

				expect(onEvent).not.toHaveBeenCalled();

				host.vfsDeleteFile("/root/file.txt");

				expect(onEvent).toHaveBeenCalledExactlyOnceWith("/root/file.txt");
			});

			it("reports directory deletion", () => {
				const host = createVFSLinterHost({
					caseSensitive: true,
					cwd: "/root",
				});
				const onEvent = vi.fn();

				host.vfsUpsertFile("/root/nested/file.txt", "content");
				using _ = host.watchDirectorySync("/root", onEvent, {
					ignoredPaths: [],
					recursive: false,
				});

				expect(onEvent).not.toHaveBeenCalled();

				host.vfsDeleteFile("/root/nested/file.txt");

				expect(onEvent).toHaveBeenCalledExactlyOnceWith("/root/nested");
			});
		});

		describe("recursive", () => {
			it("reports file creation", () => {
				const host = createVFSLinterHost({
					caseSensitive: true,
					cwd: "/root",
				});
				const onEvent = vi.fn();

				using _ = host.watchDirectorySync("/root", onEvent, {
					ignoredPaths: [],
					recursive: true,
				});

				host.vfsUpsertFile("/root/nested/file.txt", "content");

				expect(onEvent).toHaveBeenCalledExactlyOnceWith(
					"/root/nested/file.txt",
				);
			});

			it("reports file editing", () => {
				const host = createVFSLinterHost({
					caseSensitive: true,
					cwd: "/root",
				});
				const onEvent = vi.fn();

				host.vfsUpsertFile("/root/nested/file.txt", "content");
				using _ = host.watchDirectorySync("/root", onEvent, {
					ignoredPaths: [],
					recursive: true,
				});

				expect(onEvent).not.toHaveBeenCalled();

				host.vfsUpsertFile("/root/nested/file.txt", "new content");

				expect(onEvent).toHaveBeenCalledExactlyOnceWith(
					"/root/nested/file.txt",
				);
			});

			it("reports file deletion", () => {
				const host = createVFSLinterHost({
					caseSensitive: true,
					cwd: "/root",
				});
				const onEvent = vi.fn();

				host.vfsUpsertFile("/root/nested/file.txt", "content");
				using _ = host.watchDirectorySync("/root", onEvent, {
					ignoredPaths: [],
					recursive: true,
				});

				expect(onEvent).not.toHaveBeenCalled();

				host.vfsDeleteFile("/root/nested/file.txt");

				expect(onEvent).toHaveBeenCalledExactlyOnceWith(
					"/root/nested/file.txt",
				);
			});
		});

		it("propagates correct params to base host watcher", () => {
			const baseHost = {
				...createVFSLinterHost({ caseSensitive: true, cwd: "/root" }),
				watchDirectorySync: vi.fn(() => ({
					[Symbol.dispose]: vi.fn(),
				})),
			};
			const host = createVFSLinterHost({ baseHost });

			using _ = host.watchDirectorySync("/root/file.txt", vi.fn(), {
				ignoredPaths: [],
				pollingInterval: 555,
				recursive: false,
			});

			expect(baseHost.watchDirectorySync).toHaveBeenCalledExactlyOnceWith(
				"/root/file.txt",
				expect.any(Function),
				{
					ignoredPaths: [],
					pollingInterval: 555,
					recursive: false,
				},
			);
		});

		it("disposes base host watcher", () => {
			const dispose = vi.fn();
			const baseHost = {
				...createVFSLinterHost({ caseSensitive: true, cwd: "/root" }),
				watchDirectorySync: () => ({ [Symbol.dispose]: dispose }),
			};
			const host = createVFSLinterHost({ baseHost });

			{
				using _ = host.watchDirectorySync("/root/file.txt", vi.fn(), {
					ignoredPaths: [],
					recursive: false,
				});

				expect(dispose).not.toHaveBeenCalled();
			}

			expect(dispose).toHaveBeenCalledExactlyOnceWith();
		});
	});

	describe("glob", () => {
		it.each([false, true])(
			"uses cwd identity while preserving display paths with caseSensitive=%s",
			async (caseSensitive) => {
				const baseHost = createVFSLinterHost({ caseSensitive, cwd: "/Root" });
				baseHost.vfsUpsertFile("/Root/src/file.ts", "base");
				baseHost.vfsUpsertFile("/Root/Base.ts", "base");
				const host = createVFSLinterHost({ baseHost });
				host.vfsUpsertFile("/Root/Src/File.ts", "overlay");
				host.vfsUpsertFile("/ROOT-sibling/Outside.ts", "");
				host.vfsUpsertFile("/ROOT2/Outside.ts", "");

				await Promise.all(
					["/ROOT", "/ROOT/"].map(async (cwd) => {
						await expect(
							host.glob(["**/*.ts"], { cwd, exclude: [] }),
						).resolves.toEqual(caseSensitive ? [] : ["Src/File.ts", "Base.ts"]);
					}),
				);
				await expect(
					host.glob(["**/*.ts"], { cwd: "/Root", exclude: [] }),
				).resolves.toEqual(
					caseSensitive
						? ["Src/File.ts", "src/file.ts", "Base.ts"]
						: ["Src/File.ts", "Base.ts"],
				);
			},
		);

		it("preserves relative paths when lowercasing changes the length of a directory name", async () => {
			const cwd = "/i\u0307";
			const host = createVFSLinterHost({ caseSensitive: false, cwd });
			host.vfsUpsertFile("/İ/.../Index.ts", "");

			await expect(
				host.glob(["**/*.ts"], { cwd, exclude: [] }),
			).resolves.toEqual([".../Index.ts"]);
		});

		it.each(["/", "C:/"])(
			"preserves root cwd containment for %s",
			async (cwd) => {
				const host = createVFSLinterHost({ caseSensitive: false, cwd });
				host.vfsUpsertFile(`${cwd}Src/File.ts`, "");

				await expect(
					host.glob(["**/*.ts"], { cwd, exclude: [] }),
				).resolves.toEqual(["Src/File.ts"]);
			},
		);

		it("returns overlay paths relative to options.cwd", async () => {
			const host = createVFSLinterHost({ caseSensitive: true, cwd: "/root" });
			host.vfsUpsertFile("/root/src/file.ts", "");
			host.vfsUpsertFile("/root/readme.md", "");

			const matches = await host.glob(["**/*.ts"], {
				cwd: "/root",
				exclude: [],
			});

			expect(matches).toEqual(["src/file.ts"]);
		});

		it("merges base host results as relative paths", async () => {
			const baseHost = createVFSLinterHost({
				caseSensitive: true,
				cwd: "/root",
			});
			baseHost.vfsUpsertFile("/root/shared.ts", "");
			baseHost.vfsUpsertFile("/root/base-only.ts", "");
			const host = createVFSLinterHost({ baseHost });
			host.vfsUpsertFile("/root/overlay-only.ts", "");

			const matches = await host.glob(["**/*.ts"], {
				cwd: "/root",
				exclude: [],
			});

			expect(matches.toSorted((a, b) => a.localeCompare(b, "en-US"))).toEqual([
				"base-only.ts",
				"overlay-only.ts",
				"shared.ts",
			]);
		});

		it("lets an overlay entry shadow a base host entry at the same relative path", async () => {
			const baseHost = createVFSLinterHost({
				caseSensitive: true,
				cwd: "/root",
			});
			baseHost.vfsUpsertFile("/root/shadowed.ts", "base");
			const host = createVFSLinterHost({ baseHost });
			host.vfsUpsertFile("/root/shadowed.ts", "overlay");

			const matches = await host.glob(["**/*.ts"], {
				cwd: "/root",
				exclude: [],
			});

			expect(matches).toEqual(["shadowed.ts"]);
			expect(host.readFileSync("/root/shadowed.ts")).toEqual("overlay");
		});

		it("matches dotfiles and dot-directories", async () => {
			const host = createVFSLinterHost({ caseSensitive: true, cwd: "/root" });
			host.vfsUpsertFile("/root/.github/foo.md", "");
			host.vfsUpsertFile("/root/.changeset/a.md", "");

			const matches = await host.glob(["**/*.md"], {
				cwd: "/root",
				exclude: [],
			});

			expect(matches.toSorted((a, b) => a.localeCompare(b, "en-US"))).toEqual([
				".changeset/a.md",
				".github/foo.md",
			]);
		});

		it("honors exclude patterns against dot-paths", async () => {
			const host = createVFSLinterHost({ caseSensitive: true, cwd: "/root" });
			host.vfsUpsertFile("/root/.github/keep.md", "");
			host.vfsUpsertFile("/root/.github/drop.md", "");

			const matches = await host.glob(["**/*.md"], {
				cwd: "/root",
				exclude: [".github/drop.md"],
			});

			expect(matches).toEqual([".github/keep.md"]);
		});

		it("does not return files outside cwd", async () => {
			const host = createVFSLinterHost({ caseSensitive: true, cwd: "/root" });
			host.vfsUpsertFile("/root/inside.ts", "");
			host.vfsUpsertFile("/elsewhere/outside.ts", "");

			const matches = await host.glob(["**/*.ts"], {
				cwd: "/root",
				exclude: [],
			});

			expect(matches).toEqual(["inside.ts"]);
		});
	});
});
