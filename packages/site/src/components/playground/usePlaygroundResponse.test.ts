// @vitest-environment happy-dom
import { act, cleanup, renderHook } from "@testing-library/react";
import { defaultPlaygroundConfig } from "~/playground/playgroundConfig.ts";
import type {
	PlaygroundFile,
	PlaygroundWorkerMessage,
} from "~/playground/types.ts";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { FakeWorker } from "./test-utils/FakeWorker.ts";
import { usePlaygroundResponse } from "./usePlaygroundResponse.ts";

const firstFiles: PlaygroundFile[] = [{ code: "first", name: "index.ts" }];
const secondFiles: PlaygroundFile[] = [{ code: "second", name: "index.ts" }];

const timeoutError = "Linting took too long, so it was stopped.";

function advance(milliseconds: number): void {
	act(() => {
		vi.advanceTimersByTime(milliseconds);
	});
}

function renderResponse() {
	return renderHook(
		({ config, files }) => usePlaygroundResponse(files, config),
		{ initialProps: { config: defaultPlaygroundConfig, files: firstFiles } },
	);
}

function send(message: PlaygroundWorkerMessage): void {
	act(() => {
		FakeWorker.latest.send(message);
	});
}

describe(usePlaygroundResponse, () => {
	beforeEach(() => {
		FakeWorker.instances = [];
		vi.useFakeTimers();
		vi.stubGlobal("Worker", FakeWorker);
	});

	afterEach(() => {
		cleanup();
		vi.useRealTimers();
		vi.unstubAllGlobals();
	});

	it("is pending until the worker responds", () => {
		const { result } = renderResponse();
		advance(250);

		expect(result.current).toEqual({ isPending: true, response: undefined });

		const { files, id } = FakeWorker.latest.latestRequest;
		const response = { files: {}, id, kind: "success" } as const;
		send(response);

		expect(files).toBe(firstFiles);
		expect(result.current).toEqual({ isPending: false, response });
	});

	it("lints again with the new config when it changes", () => {
		const config = {
			...defaultPlaygroundConfig,
			json: { presets: [], rules: {} },
		};
		const { rerender } = renderResponse();
		advance(250);
		rerender({ config, files: firstFiles });
		advance(250);

		expect(FakeWorker.latest.postMessage).toHaveBeenCalledTimes(2);
		expect(FakeWorker.latest.latestRequest.config).toBe(config);
	});

	it("only sends the latest files when they change quickly", () => {
		const { rerender } = renderResponse();
		advance(100);
		rerender({ config: defaultPlaygroundConfig, files: secondFiles });
		advance(250);

		expect(FakeWorker.latest.postMessage).toHaveBeenCalledOnce();
		expect(FakeWorker.latest.latestRequest.files).toBe(secondFiles);
	});

	it("ignores responses for outdated files", () => {
		const { rerender, result } = renderResponse();
		advance(250);
		const { id } = FakeWorker.latest.latestRequest;
		rerender({ config: defaultPlaygroundConfig, files: secondFiles });
		send({ files: {}, id, kind: "success" });

		expect(result.current).toEqual({ isPending: true, response: undefined });
	});

	it("doesn't time out while the worker is still loading", () => {
		const { result } = renderResponse();
		advance(250 + 60_000);

		expect(result.current).toEqual({ isPending: true, response: undefined });
		expect(FakeWorker.latest.terminate).not.toHaveBeenCalled();
	});

	it("stops the worker when linting takes too long after loading", () => {
		const { result } = renderResponse();
		advance(250);
		send({ kind: "ready" });
		advance(19_999);

		expect(result.current.response).toBeUndefined();

		advance(1);

		expect(result.current).toEqual({
			isPending: false,
			response: expect.objectContaining({
				error: timeoutError,
				kind: "failure",
			}),
		});
		expect(FakeWorker.latest.terminate).toHaveBeenCalledOnce();
	});

	it("still times out when files change while the worker is stuck", () => {
		const { rerender, result } = renderResponse();
		advance(250);
		send({ kind: "ready" });
		advance(15_000);
		rerender({ config: defaultPlaygroundConfig, files: secondFiles });
		advance(5000);

		expect(result.current.response).toEqual(
			expect.objectContaining({ error: timeoutError }),
		);
	});

	it("doesn't time out after the worker responds", () => {
		const { result } = renderResponse();
		advance(250);
		const { id } = FakeWorker.latest.latestRequest;
		send({ kind: "ready" });
		send({ files: {}, id, kind: "success" });
		advance(60_000);

		expect(result.current.response?.kind).toBe("success");
	});

	it("retries with a new worker when files change after the worker fails to load", () => {
		const { rerender, result } = renderResponse();
		const failedWorker = FakeWorker.latest;
		act(() => {
			failedWorker.dispatchEvent(new Event("error"));
		});

		expect(result.current.response).toEqual(
			expect.objectContaining({
				error: "The playground's linter failed to load. Edit a file to retry.",
			}),
		);

		rerender({ config: defaultPlaygroundConfig, files: secondFiles });
		advance(250);

		expect(FakeWorker.latest).not.toBe(failedWorker);
		expect(FakeWorker.latest.latestRequest.files).toBe(secondFiles);
	});

	it("terminates the worker when unmounted", () => {
		const { unmount } = renderResponse();
		unmount();

		expect(FakeWorker.latest.terminate).toHaveBeenCalledOnce();
	});
});
