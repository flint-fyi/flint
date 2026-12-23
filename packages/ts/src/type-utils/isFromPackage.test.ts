import { describe, expect, it, vi } from "vitest";

import type { LinterHost } from "@flint.fyi/core";
import type { AST } from "@flint.fyi/typescript-language";
import { SyntaxKind } from "@flint.fyi/typescript-language/native/ast";
import type { Program } from "@flint.fyi/typescript-language/native/sync";

import { isFromPackage } from "./isFromPackage.ts";

function createDeclaration(fileName: string): AST.Declaration {
	return {
		getSourceFile: () => ({ fileName }),
		kind: SyntaxKind.VariableDeclaration,
		parent: { kind: SyntaxKind.SourceFile },
	} as unknown as AST.Declaration;
}

function createHost(
	files: Record<string, string> = {},
	readFileSync = vi.fn((filePath: string) => files[filePath]),
): LinterHost {
	return { readFileSync } as unknown as LinterHost;
}

function createProgram({
	isFromExternalLibrary = true,
	packageJsonDirectory,
}: {
	isFromExternalLibrary?: boolean;
	packageJsonDirectory?: string;
}): Program {
	return {
		getSourceFileMetadata: () =>
			packageJsonDirectory === undefined ? undefined : { packageJsonDirectory },
		isSourceFileFromExternalLibrary: () => isFromExternalLibrary,
	} as unknown as Program;
}

describe(isFromPackage, () => {
	it("returns false when the declaration is not from an external library", () => {
		const declaration = createDeclaration(
			"/repository/node_modules/test-pkg/index.d.ts",
		);

		expect(
			isFromPackage(
				declaration,
				"test-pkg",
				createProgram({ isFromExternalLibrary: false }),
				createHost(),
			),
		).toBe(false);
	});

	it("returns false when an external file has no package.json directory", () => {
		const declaration = createDeclaration("/repository/vendor/index.d.ts");

		expect(
			isFromPackage(declaration, "test-pkg", createProgram({}), createHost()),
		).toBe(false);
	});

	it("returns true when a symlinked package's package.json name matches", () => {
		const declaration = createDeclaration(
			"/repository/libraries/renamed/index.d.ts",
		);
		const host = createHost({
			"/repository/libraries/renamed/package.json": `{ "name": "@test-scope/pkg" }`,
		});

		expect(
			isFromPackage(
				declaration,
				"@test-scope/pkg",
				createProgram({
					packageJsonDirectory: "/repository/libraries/renamed",
				}),
				host,
			),
		).toBe(true);
	});

	it("returns true when a symlinked package's package.json name is the matching @types package", () => {
		const declaration = createDeclaration(
			"/repository/libraries/types/index.d.ts",
		);
		const host = createHost({
			"/repository/libraries/types/package.json": `{ "name": "@types/test-scope__pkg" }`,
		});

		expect(
			isFromPackage(
				declaration,
				"@test-scope/pkg",
				createProgram({ packageJsonDirectory: "/repository/libraries/types" }),
				host,
			),
		).toBe(true);
	});

	it.each([
		["test-pkg", "/repository/libraries/test-pkg"],
		["@test-scope/pkg", "/repository/libraries/@test-scope/pkg"],
	])(
		"returns true when a symlinked package's directory names %s and it has no package.json",
		(packageName, packageJsonDirectory) => {
			const declaration = createDeclaration(
				`${packageJsonDirectory}/index.d.ts`,
			);

			expect(
				isFromPackage(
					declaration,
					packageName,
					createProgram({ packageJsonDirectory }),
					createHost(),
				),
			).toBe(true);
		},
	);

	it("returns false when a symlinked package's directory and package.json name another package", () => {
		const declaration = createDeclaration(
			"/repository/libraries/other/index.d.ts",
		);
		const host = createHost({
			"/repository/libraries/other/package.json": `{ "name": "@test-scope/other" }`,
		});

		expect(
			isFromPackage(
				declaration,
				"@test-scope/pkg",
				createProgram({ packageJsonDirectory: "/repository/libraries/other" }),
				host,
			),
		).toBe(false);
	});

	it("reads each package.json once per host when checked repeatedly", () => {
		const declaration = createDeclaration(
			"/repository/libraries/renamed/index.d.ts",
		);
		const files: Record<string, string> = {
			"/repository/libraries/renamed/package.json": `{ "name": "test-pkg" }`,
		};
		const program = createProgram({
			packageJsonDirectory: "/repository/libraries/renamed",
		});
		const firstReadFileSync = vi.fn((filePath: string) => files[filePath]);
		const secondReadFileSync = vi.fn((filePath: string) => files[filePath]);
		const firstHost = createHost(files, firstReadFileSync);
		const secondHost = createHost(files, secondReadFileSync);

		const results = [
			isFromPackage(declaration, "test-pkg", program, firstHost),
			isFromPackage(declaration, "test-pkg", program, firstHost),
			isFromPackage(declaration, "test-pkg", program, secondHost),
		];

		expect(results).toEqual([true, true, true]);
		expect(firstReadFileSync).toHaveBeenCalledOnce();
		expect(secondReadFileSync).toHaveBeenCalledOnce();
	});
});
