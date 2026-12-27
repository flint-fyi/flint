import { lintPlaygroundFiles } from "./lintPlaygroundFiles.ts";
import type { PlaygroundRequest, PlaygroundWorkerMessage } from "./types.ts";

// @typescript-eslint/project-service reads these Node.js globals when creating
// a project service, even though Flint's TypeScript server host replaces them.
if (!("setImmediate" in globalThis)) {
	Object.assign(globalThis, {
		clearImmediate: clearTimeout,
		setImmediate: setTimeout,
	});
}

let isLinting = false;
let nextRequest: PlaygroundRequest | undefined;

globalThis.addEventListener(
	"message",
	(event: MessageEvent<PlaygroundRequest>) => {
		nextRequest = event.data;

		if (!isLinting) {
			lintNextRequest();
		}
	},
);

function lintNextRequest(): void {
	const request = nextRequest;
	if (!request) {
		isLinting = false;
		return;
	}

	isLinting = true;
	nextRequest = undefined;

	lintPlaygroundFiles(
		request.files,
		() => {
			postWorkerMessage({ kind: "ready" });
		},
		request.packageTypes,
	)
		.then((files) => {
			postWorkerMessage({ files, id: request.id, kind: "success" });
		})
		.catch((error: unknown) => {
			postWorkerMessage({
				error: error instanceof Error ? error.message : String(error),
				id: request.id,
				kind: "failure",
			});
		})
		.finally(lintNextRequest);
}

function postWorkerMessage(message: PlaygroundWorkerMessage): void {
	// Chromium replaces deeply nested objects with null when they leave the sandbox.
	globalThis.postMessage(JSON.stringify(message));
}
