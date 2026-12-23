import { describe, expect, it, vi } from "vitest";

import { createVFSLinterHost } from "@flint.fyi/core";

import { createTypeScriptProjectSession } from "./createTypeScriptProjectSession.ts";
import { registerTypeScriptTransport } from "./typeScriptTransport.ts";

const mocks = vi.hoisted(() => ({
	apiOptions: [] as unknown[],
}));

vi.mock("typescript-native/sync", () => ({
	API: class {
		close = vi.fn();

		constructor(options: unknown) {
			mocks.apiOptions.push(options);
		}

		// flint-disable-next-line ts/classMethodsThis
		createSnapshot() {
			return { dispose: vi.fn() };
		}
	},
}));

describe(`${createTypeScriptProjectSession.name} transports`, () => {
	it("sends requests over a registered transport when one is registered", () => {
		const transport = {
			close: vi.fn(),
			lastBytesReceived: 0,
			lastBytesSent: 0,
			requestBinarySync: vi.fn(),
			requestSync: vi.fn(),
		};
		const factory = vi.fn(() => transport);
		const unregister = registerTypeScriptTransport(factory);

		try {
			createTypeScriptProjectSession(
				createVFSLinterHost({ caseSensitive: false, cwd: "/repo" }),
			)[Symbol.dispose]();
		} finally {
			unregister();
		}

		expect(factory).toHaveBeenCalledWith({
			currentDirectory: "/repo",
			useCaseSensitiveFileNames: false,
		});
		expect(mocks.apiOptions).toEqual([{ fs: expect.any(Object), transport }]);
	});
});
