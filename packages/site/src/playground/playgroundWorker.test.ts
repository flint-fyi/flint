import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { defaultPlaygroundConfig } from "./playgroundConfig.ts";
import type { PlaygroundFileResult, PlaygroundRequest } from "./types.ts";

const mockLintPlaygroundFiles = vi.hoisted(() => vi.fn());

vi.mock("./lintPlaygroundFiles.ts", () => ({
	lintPlaygroundFiles: mockLintPlaygroundFiles,
}));

const config = defaultPlaygroundConfig;
const files = [{ code: "", name: "index.ts" }];
const results: Record<string, PlaygroundFileResult> = {
	"index.ts": { reports: [] },
};

describe("playgroundWorker", () => {
	const postMessage = vi.fn();
	let sendRequest: (request: PlaygroundRequest) => void;

	beforeEach(async () => {
		vi.resetModules();
		vi.stubGlobal("postMessage", postMessage);
		vi.stubGlobal(
			"addEventListener",
			(
				_type: string,
				listener: (event: { data: PlaygroundRequest }) => void,
			) => {
				sendRequest = (data): void => {
					listener({ data });
				};
			},
		);

		await import("./playgroundWorker.ts");
	});

	afterEach(() => {
		vi.unstubAllGlobals();
	});

	it("posts a ready message before the results", async () => {
		mockLintPlaygroundFiles.mockImplementation(
			(_files: unknown, _config: unknown, onReady: () => void) => {
				onReady();
				return Promise.resolve(results);
			},
		);

		sendRequest({ config, files, id: 1 });

		await vi.waitFor(() => {
			expect(postMessage.mock.calls).toEqual([
				[{ kind: "ready" }],
				[{ files: results, id: 1, kind: "success" }],
			]);
		});
	});

	it("posts a failure when linting throws an error", async () => {
		mockLintPlaygroundFiles.mockRejectedValue(new Error("Oh no!"));

		sendRequest({ config, files, id: 1 });

		await vi.waitFor(() => {
			expect(postMessage.mock.calls).toEqual([
				[{ error: "Oh no!", id: 1, kind: "failure" }],
			]);
		});
	});

	it("only lints the latest request received while linting", async () => {
		const firstLint =
			Promise.withResolvers<Record<string, PlaygroundFileResult>>();
		mockLintPlaygroundFiles
			.mockReturnValueOnce(firstLint.promise)
			.mockResolvedValue(results);

		sendRequest({ config, files, id: 1 });
		sendRequest({ config, files, id: 2 });
		sendRequest({ config, files, id: 3 });
		firstLint.resolve(results);

		await vi.waitFor(() => {
			expect(postMessage.mock.calls).toEqual([
				[{ files: results, id: 1, kind: "success" }],
				[{ files: results, id: 3, kind: "success" }],
			]);
		});
	});
});
