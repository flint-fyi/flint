import { serverFS } from "tsrs/fs";
import { API, JsxEmit } from "tsrs/sync";

import { createTsrsTransport } from "../createTsrsTransport.ts";
import type * as AST from "../types/ast.ts";

const files = new Map<string, string>();
const api = new API({
	fs: {
		directoryExists: serverFS.useOS,
		fileExists: (fileName) => files.has(fileName),
		getAccessibleEntries: serverFS.useOS,
		readFile: (fileName) => files.get(fileName),
		realpath: serverFS.useOS,
		removeFile: serverFS.useOS,
		stat: serverFS.useOS,
		writeFile: serverFS.useOS,
	},
	transport: createTsrsTransport({ caseSensitive: true, cwd: "/repo" }),
});
let fileIndex = 0;

export function createNativeSourceFile(
	sourceText: string,
	extension = ".ts",
): AST.SourceFile {
	const fileName = `/repo/test-${String(fileIndex++)}${extension}`;
	files.set(fileName, sourceText);
	const program = api.createProgram([fileName], {
		allowJs: true,
		jsx: JsxEmit.Preserve,
		noLib: true,
	});
	const sourceFile = program.getSourceFile(fileName);
	if (!sourceFile) {
		throw new Error(`Expected native program to contain ${fileName}.`);
	}
	return sourceFile as unknown as AST.SourceFile;
}
