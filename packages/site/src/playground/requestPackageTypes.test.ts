import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { PlaygroundFile } from "./types.ts";

const packageFile: PlaygroundFile = {
	code: 'import { z } from "zod";',
	name: "index.ts",
};

const workers: FakeTypesWorker[] = [];

class FakeTypesWorker extends EventTarget {
	readonly postMessage =
		vi.fn<(files: PlaygroundFile[], ports: MessagePort[]) => void>();

	constructor() {
		super();
		workers.push(this);
	}
}

describe("requestPackageTypes", () => {
	let requestPackageTypes: (
		files: readonly PlaygroundFile[],
	) => Promise<Map<string, string>> | undefined;

	beforeEach(async () => {
		workers.length = 0;
		vi.stubGlobal("Worker", FakeTypesWorker);
		vi.resetModules();
		({ requestPackageTypes } = await import("./requestPackageTypes.ts"));
	});

	afterEach(() => {
		vi.unstubAllGlobals();
	});

	it.each<[string, PlaygroundFile]>([
		["no imports", { code: "export {};", name: "index.ts" }],
		["a relative import", { code: 'import "./a.ts";', name: "index.ts" }],
		["an import in JSON", { ...packageFile, name: "data.json" }],
	])("doesn't start a worker for %s", (_, file) => {
		expect(requestPackageTypes([file])).toBeUndefined();
		expect(workers).toHaveLength(0);
	});

	it("resolves with the types its worker loads for TypeScript files", async () => {
		const packageTypes = new Map([["/index.d.ts", "export {};"]]);
		const request = requestPackageTypes([
			packageFile,
			{ code: "{}", name: "data.json" },
		]);
		const [files, [port]] = workers[0].postMessage.mock.lastCall ?? [[], []];
		port.postMessage(packageTypes);

		expect(files).toEqual([packageFile]);
		await expect(request).resolves.toEqual(packageTypes);
	});

	it("resolves without types when its worker fails, then retries with another", async () => {
		const request = requestPackageTypes([packageFile]);
		workers[0].dispatchEvent(new Event("error"));

		await expect(request).resolves.toEqual(new Map());

		expect(requestPackageTypes([packageFile])).toBeInstanceOf(Promise);
		expect(workers).toHaveLength(2);
	});
});
