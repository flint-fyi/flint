import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { describe, expect, it, vi } from "vitest";

import { createDiskBackedLinterHost } from "./createDiskBackedLinterHost.ts";

describe(createDiskBackedLinterHost, () => {
	it("detects recreation between closing fs.watch and registering fs.watchFile", () => {
		const directory = fs.mkdtempSync(
			path.join(os.tmpdir(), "flint-watch-handoff-"),
		);
		const filePath = path.join(directory, "watched.txt");
		fs.writeFileSync(filePath, "original");
		let onNativeEvent: ((event: string, filename: string) => void) | undefined;
		const watcher = { close: vi.fn(), on: vi.fn().mockReturnThis() };
		// spyOn binds to the last fs.watch overload, which takes no options argument.
		using nativeWatch = vi.spyOn(fs, "watch").mockImplementation(((
			_path: string,
			_options: object,
			listener: typeof onNativeEvent,
		) => {
			onNativeEvent = listener;
			return watcher as unknown as fs.FSWatcher;
		}) as typeof fs.watch);
		using pollingWatch = vi.spyOn(fs, "watchFile").mockImplementation(() => {
			fs.writeFileSync(filePath, "recreated");
			return undefined as never;
		});
		using pollingUnwatch = vi.spyOn(fs, "unwatchFile");
		const onEvent = vi.fn();

		try {
			const host = createDiskBackedLinterHost(directory);
			using _watch = host.watchFileSync(filePath, onEvent, {
				ignoredPaths: [],
			});
			fs.rmSync(filePath);
			onNativeEvent?.("rename", path.basename(filePath));

			expect(onEvent).toHaveBeenCalledWith("deleted");
			expect(onEvent).toHaveBeenLastCalledWith("created");
			expect(pollingWatch).toHaveBeenCalledOnce();
			expect(pollingUnwatch).toHaveBeenCalledOnce();
			expect(nativeWatch).toHaveBeenCalledTimes(2);
		} finally {
			fs.rmSync(directory, { force: true, recursive: true });
		}
	});

	it("resumes fs.watch without an event when the file still exists after a watcher error", () => {
		const directory = fs.mkdtempSync(
			path.join(os.tmpdir(), "flint-watch-handoff-"),
		);
		const filePath = path.join(directory, "watched.txt");
		fs.writeFileSync(filePath, "original");
		let onNativeError: (() => void) | undefined;
		const watcher = {
			close: vi.fn(),
			on: vi.fn((_event: string, listener: () => void) => {
				onNativeError = listener;
				return watcher;
			}),
		};
		using nativeWatch = vi
			.spyOn(fs, "watch")
			.mockImplementation((() => watcher) as unknown as typeof fs.watch);
		using pollingWatch = vi
			.spyOn(fs, "watchFile")
			.mockImplementation(() => undefined as never);
		const onEvent = vi.fn();

		try {
			const host = createDiskBackedLinterHost(directory);
			using _watch = host.watchFileSync(filePath, onEvent, {
				ignoredPaths: [],
			});
			onNativeError?.();

			expect(onEvent).not.toHaveBeenCalled();
			expect(pollingWatch).toHaveBeenCalledOnce();
			expect(nativeWatch).toHaveBeenCalledTimes(2);
		} finally {
			fs.rmSync(directory, { force: true, recursive: true });
		}
	});
});
