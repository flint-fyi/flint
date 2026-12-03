import ts from "typescript";
import { describe, expect, it } from "vitest";

import { declarationIncludesGlobal } from "./declarationIncludesGlobal.ts";

function createDeclaration(
	fileName: string,
	code = "declare class Response {}",
): ts.Declaration {
	const sourceFile = ts.createSourceFile(
		fileName,
		code,
		ts.ScriptTarget.ESNext,
		true,
	);
	const statement = sourceFile.statements[0];
	if (
		!statement ||
		(!ts.isClassDeclaration(statement) && !ts.isModuleDeclaration(statement))
	) {
		throw new Error(`Expected declaration in test source file: ${fileName}`);
	}

	return statement;
}

function createProgram(isDefaultLibrary: boolean): ts.Program {
	return {
		isSourceFileDefaultLibrary: () => isDefaultLibrary,
	} as unknown as ts.Program;
}

describe(declarationIncludesGlobal, () => {
	it("returns true when the source file is a TypeScript default library", () => {
		const declaration = createDeclaration("/project/lib.esnext.d.ts");

		expect(declarationIncludesGlobal(declaration, createProgram(true))).toBe(
			true,
		);
	});

	it("returns true for TypeScript lib.*.d.ts files", () => {
		const declaration = createDeclaration("/project/lib.custom.d.ts");

		expect(declarationIncludesGlobal(declaration, createProgram(false))).toBe(
			true,
		);
	});

	it.each([
		"node_modules/@types/node/globals.d.ts",
		"/project/node_modules/@types/node/globals.d.ts",
		"/project/node_modules/.pnpm/@types+node@26.6.11/node_modules/@types/node/globals.d.ts",
		"node_modules/undici-types/fetch.d.ts",
		"/project/node_modules/undici-types/fetch.d.ts",
		"/project/node_modules/.pnpm/undici-types@8.9.0/node_modules/undici-types/fetch.d.ts",
	])("returns true for Node global type file %s", (fileName) => {
		const declaration = createDeclaration(fileName);

		expect(declarationIncludesGlobal(declaration, createProgram(false))).toBe(
			true,
		);
	});

	it("returns false for user global augmentations outside standard libraries", () => {
		const declaration = createDeclaration(
			"/project/src/globals.d.ts",
			"declare global { class Response {} }\nexport {};",
		);

		expect(declarationIncludesGlobal(declaration, createProgram(false))).toBe(
			false,
		);
	});

	it.each([
		"file.ts",
		"/project/node_modules/other-package/index.d.ts",
		"/project/node_modules/@types/other/index.d.ts",
		"/project/my_node_modules/@types/node/globals.d.ts",
		"/project/my_node_modules/undici-types/fetch.d.ts",
	])("returns false for non-global declaration file %s", (fileName) => {
		const declaration = createDeclaration(fileName);

		expect(declarationIncludesGlobal(declaration, createProgram(false))).toBe(
			false,
		);
	});
});
