// Checks that this machine loads the given platform's package, and that its
// addon type checks a file against the library files it embeds.
import { existsSync } from "node:fs";
import path from "node:path";

import { serverFS } from "tsrs/fs";
import { API } from "tsrs/sync";

import { createTsrsTransport } from "../src/createTsrsTransport.ts";
import { getTsrsBindingPlatformName } from "../src/tsrsBindingPlatforms.ts";

const [expected] = process.argv.slice(2);
const actual = getTsrsBindingPlatformName();
if (actual !== expected) {
	throw new Error(`Expected this machine to be ${expected}, not ${actual}.`);
}

const localBuild = path.join(import.meta.dirname, "../tsrs.node");
if (existsSync(localBuild)) {
	throw new Error(`Remove ${localBuild}, which the loader would pick first.`);
}

const fileName = "/smoke/index.ts";
const api = new API({
	fs: {
		directoryExists: serverFS.useOS,
		fileExists: (requested) => requested === fileName,
		getAccessibleEntries: serverFS.useOS,
		readFile: (requested) =>
			requested === fileName
				? 'export const values: number[] = ["text"].map((value) => value.at(0));\n'
				: undefined,
		realpath: serverFS.identity,
		removeFile: serverFS.noop,
		stat: serverFS.useOS,
		writeFile: serverFS.noop,
	},
	transport: createTsrsTransport({ caseSensitive: true, cwd: "/smoke" }),
});

try {
	const codes = api
		.createProgram([fileName], { lib: ["lib.es2022.d.ts"], strict: true })
		.getSemanticDiagnostics(fileName)
		.map((diagnostic) => diagnostic.code);
	if (codes.join(", ") !== "2322") {
		throw new Error(`Expected one TS2322, not: ${codes.join(", ")}.`);
	}
} finally {
	api.close();
}

console.log(`The ${actual} tsrs binding type checked a file.`);
