import type { Program } from "typescript-native/sync";
import { describe, expect, it } from "vitest";

import type * as AST from "../types/ast.ts";
import { declarationIncludesGlobal } from "./declarationIncludesGlobal.ts";

function createDeclaration(path: string): AST.Declaration {
	return {
		getSourceFile: () => ({ path }),
	} as unknown as AST.Declaration;
}

function createProgram(isDefaultLibrary: boolean): Program {
	return {
		getSourceFileMetadataByPath: () => ({ isDefaultLibrary }),
	} as unknown as Program;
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
	])("returns true for Node global type file %s", (path) => {
		const declaration = createDeclaration(path);

		expect(declarationIncludesGlobal(declaration, createProgram(false))).toBe(
			true,
		);
	});

	it.each([
		"file.ts",
		"/project/src/globals.d.ts",
		"/project/node_modules/other-package/index.d.ts",
		"/project/node_modules/@types/other/index.d.ts",
		"/project/my_node_modules/@types/node/globals.d.ts",
		"/project/my_node_modules/undici-types/fetch.d.ts",
	])("returns false for non-global declaration file %s", (path) => {
		const declaration = createDeclaration(path);

		expect(declarationIncludesGlobal(declaration, createProgram(false))).toBe(
			false,
		);
	});
});
