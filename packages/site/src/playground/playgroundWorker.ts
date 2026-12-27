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

// Dependencies of the package.json plugin read these Node.js globals as they load.
if (!("process" in globalThis)) {
	Object.assign(globalThis, {
		process: {
			browser: true,
			cwd: () => "/",
			emit: () => false,
			env: {},
			platform: "browser",
		},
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

	lintPlaygroundFiles(request.files, request.config, () => {
		postWorkerMessage({ kind: "ready" });
	}).then(
		(files) => {
			postWorkerMessage({ files, id: request.id, kind: "success" });
			lintNextRequest();
		},
		(error: unknown) => {
			postWorkerMessage({
				error: error instanceof Error ? error.message : String(error),
				id: request.id,
				kind: "failure",
			});
			lintNextRequest();
		},
	);
}

function postWorkerMessage(message: PlaygroundWorkerMessage): void {
	globalThis.postMessage(message);
}
