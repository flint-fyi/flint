import { parentPort } from "node:worker_threads";

import { serverFS } from "tsrs/fs";
import { API } from "tsrs/sync";

import { createTsrsTransport } from "../createTsrsTransport.ts";

const fileName = "/repo/index.ts";
const api = new API({
	fs: {
		directoryExists: serverFS.useOS,
		fileExists: (requested) => requested === fileName,
		getAccessibleEntries: serverFS.useOS,
		readFile: (requested) =>
			requested === fileName ? "export const value = 1;" : undefined,
		realpath: serverFS.identity,
		removeFile: serverFS.noop,
		stat: serverFS.useOS,
		writeFile: serverFS.noop,
	},
	transport: createTsrsTransport({ caseSensitive: true, cwd: "/repo" }),
});
const program = api.createProgram([fileName], { noLib: true });

parentPort?.postMessage(program.getSourceFile(fileName)?.text);
api.close();
