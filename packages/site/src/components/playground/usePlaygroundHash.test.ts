// @vitest-environment happy-dom
import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { defaultPlaygroundConfig } from "~/playground/playgroundConfig.ts";
import {
	decodePlaygroundHash,
	encodePlaygroundHash,
	type PlaygroundState,
} from "~/playground/playgroundHash.ts";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ignoreReplaceStateEvents } from "./test-utils/ignoreReplaceStateEvents.ts";
import { usePlaygroundHash } from "./usePlaygroundHash.ts";

const defaultState: PlaygroundState = {
	activeFileName: "index.ts",
	config: defaultPlaygroundConfig,
	files: [{ code: "", name: "index.ts" }],
};
const sharedState: PlaygroundState = {
	activeFileName: "shared.ts",
	config: defaultPlaygroundConfig,
	files: [{ code: "debugger;", name: "shared.ts" }],
};

const onLoad = vi.fn<(state: PlaygroundState) => void>();

function renderPlaygroundHash() {
	return renderHook(
		({ isDefaultState, state }) =>
			usePlaygroundHash(state, isDefaultState, onLoad),
		{ initialProps: { isDefaultState: true, state: defaultState } },
	);
}

async function waitForLoad(): Promise<void> {
	await waitFor(() => {
		expect(document.documentElement.className).toBe("");
	});
}

describe(usePlaygroundHash, () => {
	let stopIgnoringEvents: () => void;

	beforeEach(() => {
		stopIgnoringEvents = ignoreReplaceStateEvents();
		history.replaceState(undefined, "", "/play");
		document.documentElement.className = "playground-loading";
	});

	afterEach(() => {
		cleanup();
		stopIgnoringEvents();
		document.documentElement.className = "";
		vi.unstubAllGlobals();
	});

	it("shows the playground without loading files when there is no hash", async () => {
		const { result } = renderPlaygroundHash();
		await waitForLoad();

		expect(onLoad).not.toHaveBeenCalled();
		expect(result.current).toMatchObject({
			hasInvalidHash: false,
			loadCount: 0,
		});
		expect(location.hash).toBe("");
	});

	it("loads files from the hash", async () => {
		history.replaceState(
			undefined,
			"",
			await encodePlaygroundHash(sharedState),
		);
		const { result } = renderPlaygroundHash();
		await waitForLoad();

		expect(onLoad.mock.calls).toEqual([[sharedState]]);
		expect(result.current).toMatchObject({
			hasInvalidHash: false,
			loadCount: 1,
		});
	});

	it("loads files again when the hash changes", async () => {
		const { result } = renderPlaygroundHash();
		await waitForLoad();
		history.replaceState(
			undefined,
			"",
			await encodePlaygroundHash(sharedState),
		);
		act(() => {
			dispatchEvent(new Event("hashchange"));
		});

		await waitFor(() => {
			expect(result.current.loadCount).toBe(1);
		});
		expect(onLoad.mock.calls).toEqual([[sharedState]]);
	});

	it("removes an invalid hash and reports it until dismissed", async () => {
		history.replaceState(undefined, "", "#files=invalid");
		const { result } = renderPlaygroundHash();
		await waitForLoad();

		expect(result.current.hasInvalidHash).toBe(true);
		expect(location.hash).toBe("");

		act(() => {
			result.current.dismissInvalidHash();
		});

		expect(result.current.hasInvalidHash).toBe(false);
	});

	it("writes changed files to the hash", async () => {
		const { rerender } = renderPlaygroundHash();
		await waitForLoad();
		rerender({ isDefaultState: false, state: sharedState });

		await waitFor(async () => {
			expect(await decodePlaygroundHash(location.hash)).toEqual(sharedState);
		});
	});

	it("removes the hash when the files and config are the default ones again", async () => {
		const { rerender } = renderPlaygroundHash();
		await waitForLoad();
		rerender({ isDefaultState: false, state: sharedState });
		await waitFor(() => {
			expect(location.hash).not.toBe("");
		});

		rerender({ isDefaultState: true, state: defaultState });

		expect(location.hash).toBe("");
	});

	it("copies a link to the files", async () => {
		const write = vi.fn<(items: ClipboardItem[]) => Promise<void>>();
		vi.stubGlobal(
			"ClipboardItem",
			class {
				constructor(readonly data: Record<string, Promise<Blob>>) {}
			},
		);
		vi.stubGlobal("navigator", { clipboard: { write } });
		const { result } = renderPlaygroundHash();
		await waitForLoad();

		await result.current.copyLink();

		const [item] = write.mock.calls[0][0] as unknown as {
			data: Record<string, Promise<Blob>>;
		}[];
		const link = await (await item.data["text/plain"]).text();

		expect(link).toBe(location.href);
		expect(await decodePlaygroundHash(new URL(link).hash)).toEqual(
			defaultState,
		);
	});
});
