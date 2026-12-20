import {
	mkdir,
	mkdtemp,
	realpath,
	rm,
	symlink,
	writeFile,
} from "node:fs/promises";
import os from "node:os";
import path from "node:path";

import { serverFS } from "typescript-native/fs";
import {
	API,
	JsxEmit,
	ModuleKind,
	ModuleResolutionKind,
} from "typescript-native/sync";
import { describe, expect, it, vi } from "vitest";

import { nullThrows } from "@flint.fyi/utils";

import { collectReferencedFilePaths } from "./collectReferencedFilePaths.ts";
import { getTypeScriptBackend } from "./getTypeScriptBackend.ts";
import type * as AST from "./types/ast.ts";

describe(collectReferencedFilePaths, () => {
	it("uses typeChecker-resolved declarations for supported module resolution forms", () => {
		const files = new Map([
			["/repo/node_modules/external/index.d.ts", "export {};"],
			["/repo/node_modules/external/package.json", '{"types":"index.d.ts"}'],
			["/repo/src/aliased.ts", "export {};"],
			["/repo/src/data.json", "{}"],
			["/repo/src/directory/index.ts", "export {};"],
			[
				"/repo/src/index.ts",
				[
					'import "@alias/path";',
					'import "./substituted.js";',
					'import data from "./data.json";',
					'import("./directory");',
					'type Declaration = import("./types.d.mts");',
					'import "external";',
				].join("\n"),
			],
			["/repo/src/substituted.ts", "export {};"],
			["/repo/src/types.d.mts", "export {};"],
		]);
		const api = new API({
			cwd: "/repo",
			fs: {
				directoryExists: (directoryName) =>
					[...files].some(([fileName]) =>
						fileName.startsWith(`${directoryName}/`),
					),
				fileExists: (fileName) => files.has(fileName),
				getAccessibleEntries: (directoryName) => {
					const entries = [...files]
						.map(([fileName]) => path.relative(directoryName, fileName))
						.filter((fileName) => !fileName.startsWith(".."));
					return {
						directories: entries
							.filter((fileName) => fileName.includes("/"))
							.map((fileName) => fileName.slice(0, fileName.indexOf("/"))),
						files: entries.filter((fileName) => !fileName.includes("/")),
						symlinks: undefined,
					};
				},
				readFile: (fileName) => files.get(fileName),
				realpath: serverFS.useOS,
				removeFile: serverFS.useOS,
				stat: serverFS.useOS,
				writeFile: serverFS.useOS,
			},
			tsserverPath: getTypeScriptBackend().executablePath,
		});
		const program = api.createProgram(["/repo/src/index.ts"], {
			allowJs: true,
			jsx: JsxEmit.Preserve,
			moduleResolution: ModuleResolutionKind.Bundler,
			paths: { "@alias/*": ["src/aliased.ts"] },
			resolveJsonModule: true,
		});
		const sourceFile = nullThrows(
			program.getSourceFile("/repo/src/index.ts"),
			"Expected the program source file.",
		) as unknown as AST.SourceFile;

		expect(
			collectReferencedFilePaths(
				program,
				program.getProject().checker,
				sourceFile,
			).toSorted(),
		).toEqual(
			[
				"/repo/src/aliased.ts",
				"/repo/src/data.json",
				"/repo/src/directory/index.ts",
				"/repo/src/substituted.ts",
				"/repo/src/types.d.mts",
			].map((fileName) => path.relative("/repo", fileName)),
		);

		program.dispose();
	});

	it("includes modules that JavaScript files only import in JSDoc", () => {
		const files = new Map([
			["/repo/src/imported.ts", "export interface Imported {}"],
			[
				"/repo/src/index.js",
				[
					'/** @import { Imported } from "./imported.ts" */',
					'/** @type {import("./typed.ts").Typed} */',
					"export const value = {};",
				].join("\n"),
			],
			["/repo/src/typed.ts", "export interface Typed {}"],
		]);
		const api = new API({
			cwd: "/repo",
			fs: {
				directoryExists: (directoryName) =>
					[...files].some(([fileName]) =>
						fileName.startsWith(`${directoryName}/`),
					),
				fileExists: (fileName) => files.has(fileName),
				getAccessibleEntries: serverFS.useOS,
				readFile: (fileName) => files.get(fileName),
				realpath: serverFS.useOS,
				removeFile: serverFS.useOS,
				stat: serverFS.useOS,
				writeFile: serverFS.useOS,
			},
			tsserverPath: getTypeScriptBackend().executablePath,
		});
		const program = api.createProgram(["/repo/src/index.js"], {
			allowImportingTsExtensions: true,
			allowJs: true,
			checkJs: true,
			noEmit: true,
			noLib: true,
		});
		const sourceFile = nullThrows(
			program.getSourceFile("/repo/src/index.js"),
			"Expected the program source file.",
		) as unknown as AST.SourceFile;

		expect(
			collectReferencedFilePaths(
				program,
				program.getProject().checker,
				sourceFile,
			).toSorted(),
		).toEqual([path.join("src", "imported.ts"), path.join("src", "typed.ts")]);

		program.dispose();
	});

	it("keys dependency paths on the program directory when it differs from the process directory", () => {
		const files = new Map([
			["/elsewhere/src/dependency.ts", "export const dependency = 1;"],
			["/elsewhere/src/index.ts", 'import "./dependency";'],
		]);
		const api = new API({
			cwd: "/elsewhere",
			fs: {
				directoryExists: (directoryName) =>
					[...files].some(([fileName]) =>
						fileName.startsWith(`${directoryName}/`),
					),
				fileExists: (fileName) => files.has(fileName),
				getAccessibleEntries: serverFS.useOS,
				readFile: (fileName) => files.get(fileName),
				realpath: serverFS.useOS,
				removeFile: serverFS.useOS,
				stat: serverFS.useOS,
				writeFile: serverFS.useOS,
			},
			tsserverPath: getTypeScriptBackend().executablePath,
		});
		const program = api.createProgram(["/elsewhere/src/index.ts"], {
			noLib: true,
		});
		const sourceFile = nullThrows(
			program.getSourceFile("/elsewhere/src/index.ts"),
			"Expected the program source file.",
		) as unknown as AST.SourceFile;

		expect(process.cwd()).not.toBe("/elsewhere");
		expect(
			collectReferencedFilePaths(
				program,
				program.getProject().checker,
				sourceFile,
			),
		).toEqual([path.join("src", "dependency.ts")]);

		program.dispose();
	});

	it("reports root files without asking the native process about them", () => {
		const files = new Map([
			["/repo/src/index.ts", 'export * from "./root";\nimport "./loose";'],
			["/repo/src/loose.ts", "export {};"],
			["/repo/src/root.ts", "export const root = 1;"],
		]);
		const api = new API({
			cwd: "/repo",
			fs: {
				directoryExists: (directoryName) =>
					[...files].some(([fileName]) =>
						fileName.startsWith(`${directoryName}/`),
					),
				fileExists: (fileName) => files.has(fileName),
				getAccessibleEntries: serverFS.useOS,
				readFile: (fileName) => files.get(fileName),
				realpath: serverFS.useOS,
				removeFile: serverFS.useOS,
				stat: serverFS.useOS,
				writeFile: serverFS.useOS,
			},
			tsserverPath: getTypeScriptBackend().executablePath,
		});
		const program = api.createProgram(
			["/repo/src/index.ts", "/repo/src/root.ts"],
			{ noLib: true },
		);
		const sourceFile = nullThrows(
			program.getSourceFile("/repo/src/index.ts"),
			"Expected the program source file.",
		) as unknown as AST.SourceFile;
		// The program's methods are lazily defined getters, which `vi.spyOn`
		// cannot replace, so observe calls through an inheriting object instead.
		const metadataSpy = vi.fn(program.getSourceFileMetadataByPath);
		const observed = Object.create(program, {
			getSourceFileMetadataByPath: { value: metadataSpy },
		}) as typeof program;

		expect(
			collectReferencedFilePaths(
				observed,
				program.getProject().checker,
				sourceFile,
			).toSorted(),
		).toEqual(
			["/repo/src/loose.ts", "/repo/src/root.ts"].map((fileName) =>
				path.relative("/repo", fileName),
			),
		);
		// Only the file that is not a root needed its metadata.
		expect(metadataSpy).toHaveBeenCalledExactlyOnceWith("/repo/src/loose.ts");

		program.dispose();
	});

	it("includes workspace packages linked through node_modules, but not installed packages", async () => {
		const root = await realpath(
			await mkdtemp(path.join(os.tmpdir(), "flint-ts-deps-")),
		);

		try {
			const files = {
				"packages/app/index.ts":
					'import { installed } from "installed";\nimport { linked } from "linked";\n',
				"packages/app/node_modules/installed/index.d.ts":
					"export declare const installed: number;\n",
				"packages/app/node_modules/installed/package.json": JSON.stringify({
					name: "installed",
					types: "./index.d.ts",
				}),
				"packages/linked/package.json": JSON.stringify({
					exports: "./src/index.ts",
					name: "linked",
				}),
				"packages/linked/src/index.ts": "export const linked = 1;\n",
			};
			await Promise.all(
				Object.entries(files).map(async ([filePath, content]) => {
					await mkdir(path.dirname(path.join(root, filePath)), {
						recursive: true,
					});
					await writeFile(path.join(root, filePath), content);
				}),
			);
			await symlink(
				path.join(root, "packages/linked"),
				path.join(root, "packages/app/node_modules/linked"),
				"junction",
			);

			const indexPath = path.join(root, "packages/app/index.ts");
			const api = new API({
				cwd: root,
				tsserverPath: getTypeScriptBackend().executablePath,
			});
			const program = api.createProgram([indexPath], {
				module: ModuleKind.NodeNext,
				moduleResolution: ModuleResolutionKind.NodeNext,
				noLib: true,
			});
			const sourceFile = nullThrows(
				program.getSourceFile(indexPath),
				"Expected the program source file.",
			) as unknown as AST.SourceFile;

			expect(
				collectReferencedFilePaths(
					program,
					program.getProject().checker,
					sourceFile,
				),
			).toEqual([path.join("packages", "linked", "src", "index.ts")]);

			program.dispose();
			api.close();
		} finally {
			await rm(root, { force: true, recursive: true });
		}
	});
});
