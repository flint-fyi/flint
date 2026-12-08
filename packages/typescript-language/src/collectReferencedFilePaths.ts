import path from "node:path";

import { SyntaxKind } from "typescript-native/ast";
import type { Checker, Program } from "typescript-native/sync";

import type * as AST from "./types/ast.ts";

// A program's root files, keyed by the canonical path its node handles carry.
// Roots are the files a config names directly, so none of them was found by
// searching node_modules: they can be reported as dependencies without
// asking the native process about them, or fetching their trees.
const rootFileNamesByProgram = new WeakMap<Program, Map<string, string>>();

export function collectReferencedFilePaths(
	program: Program,
	typeChecker: Checker,
	sourceFile: AST.SourceFile,
): string[] {
	const modulePaths = new Set<string>();
	const rootFileNamesByPath = getRootFileNamesByPath(program);
	// Cache dependencies are keyed relative to the linted project, which the
	// program was created for, rather than to wherever the process happens to
	// be running.
	const currentDirectory = program.getCurrentDirectory();

	function addModuleSpecifier(moduleSpecifier: AST.StringLiteral): void {
		const symbol = typeChecker.getSymbolAtLocation(moduleSpecifier);
		if (!symbol) {
			return;
		}

		for (const declarationHandle of symbol.declarations) {
			const rootFileName = rootFileNamesByPath.get(declarationHandle.path);
			if (rootFileName !== undefined) {
				modulePaths.add(path.relative(currentDirectory, rootFileName));
				continue;
			}
			const metadata = program.getSourceFileMetadataByPath(
				declarationHandle.path,
			);
			// Workspace packages are linked through node_modules, so check where the link points.
			if (
				!metadata ||
				(metadata.isFromExternalLibrary &&
					declarationHandle.path.includes("/node_modules/"))
			) {
				continue;
			}
			const declarationSourceFile = declarationHandle
				.resolve()
				?.getSourceFile();
			if (declarationSourceFile) {
				modulePaths.add(
					path.relative(currentDirectory, declarationSourceFile.fileName),
				);
			}
		}
	}

	function visit(node: AST.AnyNode): void {
		const moduleSpecifier = getModuleSpecifierNode(node);
		if (moduleSpecifier !== undefined) {
			addModuleSpecifier(moduleSpecifier);
		}
		// JSDoc @import tags and import() types are reparsed nodes, yet they
		// still make the file depend on the modules they name.
		node.forEachChild((child) => {
			visit(child);
		});
	}

	visit(sourceFile);
	return [...modulePaths];
}

function getModuleSpecifierNode(
	node: AST.AnyNode,
): AST.StringLiteral | undefined {
	if (
		node.kind === SyntaxKind.ImportDeclaration &&
		node.moduleSpecifier.kind === SyntaxKind.StringLiteral
	) {
		return node.moduleSpecifier;
	}

	// JSDoc @import tags are reparsed into JSImportDeclarations, which no rule
	// visits, so AST.AnyNode leaves them out.
	if ((node.kind as SyntaxKind) === SyntaxKind.JSImportDeclaration) {
		const { moduleSpecifier } = node as unknown as AST.ImportDeclaration;
		return moduleSpecifier.kind === SyntaxKind.StringLiteral
			? moduleSpecifier
			: undefined;
	}

	// Re-exports (`export * from "y"`, `export { a } from "y"`) pull in another
	// module just as imports do, so they must invalidate the cache too.
	if (
		node.kind === SyntaxKind.ExportDeclaration &&
		node.moduleSpecifier?.kind === SyntaxKind.StringLiteral
	) {
		return node.moduleSpecifier;
	}

	if (
		node.kind === SyntaxKind.ImportEqualsDeclaration &&
		node.moduleReference.kind === SyntaxKind.ExternalModuleReference &&
		node.moduleReference.expression.kind === SyntaxKind.StringLiteral
	) {
		return node.moduleReference.expression;
	}

	if (
		node.kind === SyntaxKind.CallExpression &&
		node.expression.kind === SyntaxKind.ImportKeyword &&
		node.arguments[0]?.kind === SyntaxKind.StringLiteral
	) {
		return node.arguments[0];
	}

	if (
		node.kind === SyntaxKind.ImportType &&
		node.argument.kind === SyntaxKind.LiteralType &&
		node.argument.literal.kind === SyntaxKind.StringLiteral
	) {
		return node.argument.literal;
	}

	return undefined;
}

function getRootFileNamesByPath(program: Program): Map<string, string> {
	let rootFileNamesByPath = rootFileNamesByProgram.get(program);
	if (!rootFileNamesByPath) {
		rootFileNamesByPath = new Map(
			program
				.getProject()
				.parsedCommandLine.fileNames.map((fileName) => [
					program.getCanonicalFileName(fileName),
					fileName,
				]),
		);
		rootFileNamesByProgram.set(program, rootFileNamesByPath);
	}
	return rootFileNamesByPath;
}
