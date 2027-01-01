// @vitest-environment happy-dom
import { act, cleanup, renderHook } from "@testing-library/react";
import type { PlaygroundFile } from "~/playground/types.ts";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { FakeWorker } from "./test-utils/FakeWorker.ts";
import { usePlaygroundResponse } from "./usePlaygroundResponse.ts";

vi.mock("~/playground/SandboxedWorker.ts", async () => {
	const { FakeWorker } = await import("./test-utils/FakeWorker.ts");

	return { SandboxedWorker: FakeWorker };
});

const mockRequestPackageTypes = vi.hoisted(() =>
	vi.fn<
		(files: PlaygroundFile[]) => Promise<Map<string, string>> | undefined
	>(),
);

vi.mock("~/playground/requestPackageTypes.ts", () => ({
	requestPackageTypes: mockRequestPackageTypes,
}));

const firstFiles: PlaygroundFile[] = [{ code: "first", name: "index.ts" }];
const secondFiles: PlaygroundFile[] = [{ code: "second", name: "index.ts" }];

const timeoutError = "Linting took too long, so it was stopped.";

function advance(milliseconds: number): void {
	act(() => {
		vi.advanceTimersByTime(milliseconds);
	});
}

function renderResponse() {
	return renderHook(({ files }) => usePlaygroundResponse(files), {
		initialProps: { files: firstFiles },
	});
}

function send(message: unknown): void {
	act(() => {
		FakeWorker.latest.send(message);
	});
}

describe(usePlaygroundResponse, () => {
	beforeEach(() => {
		FakeWorker.instances = [];
		vi.useFakeTimers();
	});

	afterEach(() => {
		cleanup();
		vi.useRealTimers();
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

	it("only sends the latest files when they change quickly", () => {
		const { rerender } = renderResponse();
		advance(100);
		rerender({ files: secondFiles });
		advance(250);

		expect(FakeWorker.latest.postMessage).toHaveBeenCalledOnce();
		expect(FakeWorker.latest.latestRequest.files).toBe(secondFiles);
	});

	it("sends files with their packages' types once those load", async () => {
		const packageTypes = new Map([["/index.d.ts", "export {};"]]);
		const loading = Promise.withResolvers<Map<string, string>>();
		mockRequestPackageTypes.mockReturnValueOnce(loading.promise);
		renderResponse();
		advance(250);

		expect(FakeWorker.latest.postMessage).not.toHaveBeenCalled();

		loading.resolve(packageTypes);
		await loading.promise;

		expect(FakeWorker.latest.latestRequest).toEqual(
			expect.objectContaining({ files: firstFiles, packageTypes }),
		);
	});

	it("doesn't send files that change while their packages' types load", async () => {
		const loading = Promise.withResolvers<Map<string, string>>();
		mockRequestPackageTypes.mockReturnValueOnce(loading.promise);
		const { rerender } = renderResponse();
		advance(250);
		rerender({ files: secondFiles });
		loading.resolve(new Map());
		await loading.promise;

		expect(FakeWorker.latest.postMessage).not.toHaveBeenCalled();
	});

	it("ignores responses for outdated files", () => {
		const { rerender, result } = renderResponse();
		advance(250);
		const { id } = FakeWorker.latest.latestRequest;
		rerender({ files: secondFiles });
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

	it("doesn't give the worker more time when it says it's ready again", () => {
		const { result } = renderResponse();
		advance(250);
		send({ kind: "ready" });
		advance(15_000);
		send({ kind: "ready" });
		advance(5000);

		expect(result.current.response).toEqual(
			expect.objectContaining({ error: timeoutError }),
		);
	});

	it("stops the worker when it sends an invalid response", () => {
		const { result } = renderResponse();
		advance(250);
		const { id } = FakeWorker.latest.latestRequest;
		send({ files: { "index.ts": {} }, id, kind: "success" });

		expect(result.current).toEqual({
			isPending: false,
			response: expect.objectContaining({
				error: "The playground's linter sent an invalid response.",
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
		rerender({ files: secondFiles });
		advance(5000);

		expect(result.current.response).toEqual(
			expect.objectContaining({ error: timeoutError }),
		);
	});

	it("times out when the worker gets stuck after responding", () => {
		const { rerender, result } = renderResponse();
		advance(250);
		const { id } = FakeWorker.latest.latestRequest;
		send({ kind: "ready" });
		send({ files: {}, id, kind: "success" });
		rerender({ files: secondFiles });
		advance(250 + 19_999);

		expect(result.current.isPending).toBe(true);

		advance(1);

		expect(result.current.response).toEqual(
			expect.objectContaining({ error: timeoutError }),
		);
	});

	it("only gives the worker more time for its first response to outdated files", () => {
		const { rerender, result } = renderResponse();
		advance(250);
		const { id } = FakeWorker.latest.latestRequest;
		send({ kind: "ready" });
		rerender({ files: secondFiles });
		advance(15_000);
		send({ files: {}, id, kind: "success" });
		advance(15_000);

		expect(result.current).toEqual({ isPending: true, response: undefined });

		send({ files: {}, id, kind: "success" });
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

		rerender({ files: secondFiles });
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
