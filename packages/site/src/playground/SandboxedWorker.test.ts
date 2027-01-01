// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { SandboxedWorker } from "./SandboxedWorker.ts";

function getFrame(): HTMLIFrameElement {
	const frame = document.querySelector("iframe");
	if (!frame) {
		throw new Error("No sandbox has been created.");
	}

	return frame;
}

function sendMessage(data: unknown, source: null | Window): void {
	dispatchEvent(new MessageEvent("message", { data, source }));
}

describe(SandboxedWorker, () => {
	let worker: SandboxedWorker;
	const onError = vi.fn<(event: Event) => void>();
	const onMessage = vi.fn<(event: Event) => void>();

	beforeEach(() => {
		vi.stubEnv("DEV", false);
		worker = new SandboxedWorker();
		worker.addEventListener("error", onError);
		worker.addEventListener("message", onMessage);
	});

	afterEach(() => {
		worker.terminate();
		vi.unstubAllEnvs();
	});

	it("doesn't give the sandbox the site's origin in production", () => {
		expect(getFrame().getAttribute("sandbox")).toBe("allow-scripts");
	});

	it("passes on messages from its sandbox", () => {
		sendMessage("response", getFrame().contentWindow);

		expect(onMessage).toHaveBeenCalledExactlyOnceWith(
			expect.objectContaining({ data: "response" }),
		);
		expect(onError).not.toHaveBeenCalled();
	});

	it("ignores messages from other windows", () => {
		sendMessage("response", globalThis.window);
		sendMessage("error", globalThis.window);

		expect(onMessage).not.toHaveBeenCalled();
		expect(onError).not.toHaveBeenCalled();
	});

	it("reports an error when its sandbox fails to load the worker", () => {
		sendMessage("error", getFrame().contentWindow);

		expect(onError).toHaveBeenCalledOnce();
		expect(onMessage).not.toHaveBeenCalled();
	});

	it("removes its sandbox when terminated", () => {
		worker.terminate();

		expect(document.querySelector("iframe")).toBeNull();
	});
});
