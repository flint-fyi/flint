import type { Program } from "typescript-native/sync";

import type * as AST from "./types/ast.ts";

export function getMappedSourceFiles(
	program: Program,
	sourceFile: AST.SourceFile,
): [AST.SourceFile, ...AST.SourceFile[]] {
	const sourceFiles: [AST.SourceFile, ...AST.SourceFile[]] = [sourceFile];
	for (const fileName of new Set(sourceFile.supplementalSourceFileNames)) {
		const supplementalSourceFile = program.getSourceFile(fileName);
		if (supplementalSourceFile && supplementalSourceFile !== sourceFile) {
			sourceFiles.push(supplementalSourceFile as AST.SourceFile);
		}
	}
	return sourceFiles;
}
