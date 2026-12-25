import { serverFS } from "tsrs/fs";
import { API, ModuleKind } from "tsrs/sync";

import { nullThrows } from "@flint.fyi/utils";

import { createTsrsTransport } from "../createTsrsTransport.ts";
import type * as AST from "../types/ast.ts";

const fileName = "/repo/index.mts";
let onFileExists: (() => void) | undefined;
const api = new API({
	fs: {
		directoryExists: serverFS.useOS,
		fileExists: (requested) => {
			onFileExists?.();
			return requested === fileName;
		},
		getAccessibleEntries: serverFS.useOS,
		readFile: () => 'import { other } from "./other"; other;',
		realpath: serverFS.identity,
		removeFile: serverFS.noop,
		stat: serverFS.useOS,
		writeFile: serverFS.noop,
	},
	transport: createTsrsTransport({ caseSensitive: true, cwd: "/repo" }),
});
const { checker, program } = nullThrows(
	api
		.createSnapshot({
			createPrograms: [
				{
					compilerOptions: { module: ModuleKind.NodeNext, noLib: true },
					rootFiles: [fileName],
				},
			],
		})
		.getProjects()[0],
	"The snapshot should have a project.",
);
const [, statement] = nullThrows(
	program.getSourceFile(fileName),
	"The program should have the file.",
).statements;
const { expression } = statement as AST.ExpressionStatement;

// The checker looks for a file to suggest the extension of.
onFileExists = () => {
	onFileExists = undefined;
	try {
		checker.getTypeAtLocation(expression);
	} catch (error) {
		console.log((error as Error).message);
	}
};
checker.getTypeAtLocation(expression);
api.close();
