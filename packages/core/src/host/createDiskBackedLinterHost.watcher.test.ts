import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import {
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

interface FakeWatcher {
	close: Mock;
	emitError: () => void;
	emitEvent: (event: string, filename: string) => void;
}

const pollingInterval = 100;

describe(createDiskBackedLinterHost, () => {
	let directory: string;
	let filePath: string;
	let watchers: FakeWatcher[];
	let watchImplementation: (() => void) | undefined;

	beforeEach(() => {
		vi.useFakeTimers();
		directory = fs.mkdtempSync(path.join(os.tmpdir(), "flint-watch-"));
		filePath = path.join(directory, "watched.txt");
		fs.writeFileSync(filePath, "original");
		watchers = [];
		watchImplementation = undefined;
		// spyOn binds to the last fs.watch overload, which takes no options argument.
		vi.spyOn(fs, "watch").mockImplementation(((
			_path: string,
			_options: object,
			listener: (event: string, filename: string) => void,
		) => {
			watchImplementation?.();
			let errorListener: (() => void) | undefined;
			const watcher = {
				close: vi.fn(),
				emitError: () => errorListener?.(),
				emitEvent: listener,
				on: (_event: string, callback: () => void) => {
					errorListener = callback;
					return watcher;
				},
			};
			watchers.push(watcher);
			return watcher as unknown as fs.FSWatcher;
		}) as typeof fs.watch);
	});

	afterEach(() => {
		vi.restoreAllMocks();
		vi.useRealTimers();
		fs.rmSync(directory, { force: true, recursive: true });
	});

	function watch(onEvent: (event: string) => void): Disposable {
		return createDiskBackedLinterHost(directory).watchFileSync(
			normalizePath(filePath),
			onEvent,
			{ ignoredPaths: [], pollingInterval },
		);
	}

	function watcherAt(index: number): FakeWatcher {
		const watcher = watchers[index];
		if (!watcher) {
			throw new Error(`No watcher ${index}`);
		}
		return watcher;
	}

	function deleteFile(): void {
		fs.rmSync(filePath);
		watcherAt(0).emitEvent("rename", path.basename(filePath));
	}

	it("detects recreation after the file is deleted and resumes fs.watch", () => {
		const onEvent = vi.fn();
		using _watch = watch(onEvent);
		deleteFile();
		fs.writeFileSync(filePath, "recreated");
		vi.advanceTimersByTime(pollingInterval);

		expect(onEvent).toHaveBeenLastCalledWith("created");
		expect(watchers).toHaveLength(2);
	});

	it("closes the resumed fs.watch when disposed", () => {
		const onEvent = vi.fn();
		{
			using _watch = watch(onEvent);
			deleteFile();
			fs.writeFileSync(filePath, "recreated");
			vi.advanceTimersByTime(pollingInterval);
		}

		expect(watcherAt(1).close).toHaveBeenCalledOnce();
	});

	it("does not resume fs.watch when disposed from the created callback", () => {
		const subscription: { current?: Disposable } = {};
		subscription.current = watch((event) => {
			if (event === "created") {
				subscription.current?.[Symbol.dispose]();
			}
		});
		deleteFile();
		fs.writeFileSync(filePath, "recreated");
		vi.advanceTimersByTime(pollingInterval);

		expect(watchers).toHaveLength(1);
		expect(vi.getTimerCount()).toBe(0);
	});

	it("waits one polling interval before resuming fs.watch after an error", () => {
		const onEvent = vi.fn();
		using _watch = watch(onEvent);
		watcherAt(0).emitError();

		expect(watchers).toHaveLength(1);

		vi.advanceTimersByTime(pollingInterval);

		expect(watchers).toHaveLength(2);
		expect(onEvent).not.toHaveBeenCalled();
	});

	it("falls back to polling when fs.watch throws while resuming", () => {
		const onEvent = vi.fn();
		using _watch = watch(onEvent);
		watchImplementation = () => {
			throw new Error("ENOENT");
		};
		watcherAt(0).emitError();
		vi.advanceTimersByTime(pollingInterval);

		expect(onEvent).not.toHaveBeenCalled();
		expect(vi.getTimerCount()).toBe(1);
	});

	it("reattaches fs.watch when the file is replaced by another inode", () => {
		const onEvent = vi.fn();
		using _watch = watch(onEvent);
		fs.writeFileSync(`${filePath}.tmp`, "replacement");
		fs.renameSync(`${filePath}.tmp`, filePath);
		watcherAt(0).emitEvent("rename", path.basename(filePath));

		expect(onEvent).toHaveBeenCalledExactlyOnceWith("changed");
		expect(watcherAt(0).close).toHaveBeenCalledOnce();
		expect(watchers).toHaveLength(2);
	});

	it("keeps the same fs.watch when the file is edited in place", () => {
		using _watch = watch(vi.fn());
		fs.writeFileSync(filePath, "edited");
		watcherAt(0).emitEvent("change", path.basename(filePath));

		expect(watchers).toHaveLength(1);
	});

	it("reports one deleted event when the file is deleted", () => {
		const onEvent = vi.fn();
		using _watch = watch(onEvent);
		deleteFile();

		expect(onEvent.mock.calls).toEqual([["deleted"]]);
	});

	it("reports created after deletion when the file is recreated before the listener finishes", () => {
		const onEvent = vi.fn();
		using _watch = watch(onEvent);
		const existsSync = fs.existsSync.bind(fs);
		let checks = 0;
		vi.spyOn(fs, "existsSync").mockImplementation(
			(target) =>
				(target !== normalizePath(filePath) || ++checks > 1) &&
				existsSync(target),
		);
		watcherAt(0).emitEvent("rename", path.basename(filePath));
		vi.advanceTimersByTime(pollingInterval);

		expect(onEvent.mock.calls).toEqual([["deleted"], ["created"]]);
	});
});
