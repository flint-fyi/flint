import { parentPort } from "node:worker_threads";

import { serverFS } from "tsrs/fs";
import { API } from "tsrs/sync";

import { createTsrsTransport } from "../createTsrsTransport.ts";

const api = new API({
	fs: {
		directoryExists: serverFS.useOS,
		fileExists: () => true,
		getAccessibleEntries: serverFS.useOS,
		readFile: () => {
			parentPort?.postMessage("answering a callback");
			Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0);
			return "";
		},
		realpath: serverFS.identity,
		removeFile: serverFS.noop,
		stat: serverFS.useOS,
		writeFile: serverFS.noop,
	},
	transport: createTsrsTransport({ caseSensitive: true, cwd: "/repo" }),
});

try {
	api.createProgram(["/repo/index.ts"], { noLib: true });
} finally {
	parentPort?.postMessage("went on after the callback");
}
