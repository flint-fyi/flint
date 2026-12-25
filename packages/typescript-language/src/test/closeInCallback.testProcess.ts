import { serverFS } from "tsrs/fs";
import { API } from "tsrs/sync";

import { createTsrsTransport } from "../createTsrsTransport.ts";

const files = new Map([
	["/repo/base.json", '{ "extends": "./root.json" }'],
	["/repo/index.ts", "export {};"],
	["/repo/root.json", '{ "compilerOptions": { "noLib": true } }'],
	[
		"/repo/tsconfig.json",
		'{ "extends": "./base.json", "files": ["index.ts"] }',
	],
]);
const transport = createTsrsTransport({ caseSensitive: true, cwd: "/repo" });
let armed = false;
const api = new API({
	fs: {
		directoryExists: serverFS.useOS,
		fileExists: (fileName) => files.has(fileName),
		getAccessibleEntries: serverFS.useOS,
		readFile: (fileName) => {
			// tsrs locks base.json's cache entry while it checks whether this changed.
			if (armed && fileName === "/repo/root.json") {
				if (process.argv[2] === "throw") {
					throw new Error("The disk is on fire.");
				}
				transport.close();
			}
			return files.get(fileName);
		},
		realpath: serverFS.identity,
		removeFile: serverFS.noop,
		stat: serverFS.useOS,
		writeFile: serverFS.noop,
	},
	transport,
});
const openProject = (): void => {
	api.createSnapshot({ openProjects: ["/repo/tsconfig.json"] });
};
openProject();

armed = true;
try {
	openProject();
} catch (error) {
	console.log((error as Error).message);
}
transport.close();
try {
	openProject();
} catch (error) {
	console.log((error as Error).message);
}
