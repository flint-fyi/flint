import { SyntaxKind } from "typescript-native/ast";
import { afterEach, describe, expect, it, vi } from "vitest";

import { createVFSLinterHost, type LanguageFileFactory } from "@flint.fyi/core";

import {
	throwUnknownLanguageExtension,
	typescriptLanguage,
} from "./language.ts";
import { getFileServices } from "./test/getFileServices.testUtils.ts";

describe("typescriptLanguage cache key", () => {
	afterEach(() => {
		vi.unstubAllEnvs();
	});

	it("is undefined when the default backend is used", () => {
		vi.stubEnv("FLINT_EXPERIMENTAL_TYPESCRIPT_BACKEND", undefined);

		expect(typescriptLanguage.getCacheKey?.()).toBeUndefined();
	});

	it("names the backend when tsrs is chosen", () => {
		vi.stubEnv("FLINT_EXPERIMENTAL_TYPESCRIPT_BACKEND", "tsrs");

		expect(typescriptLanguage.getCacheKey?.()).toMatch(/^tsrs@/);
	});
});

describe("typescriptLanguage file lifecycle", () => {
	it("keeps every file on the final snapshot until LIFO finalization", () => {
		const host = createVFSLinterHost({ caseSensitive: true, cwd: "/repo" });
		host.vfsUpsertFile(
			"/repo/tsconfig.json",
			JSON.stringify({
				compilerOptions: { noLib: true },
				files: ["first.ts", "second.ts"],
			}),
		);
		host.vfsUpsertFile("/repo/first.ts", "export const first = 1;");
		host.vfsUpsertFile("/repo/second.ts", "export const second = 2;");
		const factory = typescriptLanguage.createFileFactory(host);
		const first = factory.createFile({
			filePath: "/repo/first.ts",
			filePathAbsolute: "/repo/first.ts",
			sourceText: "export const first = 1;",
		});
		const firstProgram = getFileServices(first).program;
		const second = factory.createFile({
			filePath: "/repo/second.ts",
			filePathAbsolute: "/repo/second.ts",
			sourceText: "export const second = 2;",
		});

		expect(getFileServices(first).program).not.toBe(firstProgram);
		expect(getFileServices(first).program).toBe(
			getFileServices(second).program,
		);
		expect(getFileServices(first).sourceFile.fileName).toBe("/repo/first.ts");
		expect(getFileServices(second).sourceFile.fileName).toBe("/repo/second.ts");
		expect(getFileServices(first).project).toBeDefined();
		expect(getFileServices(first).program).toBeDefined();
		expect(getFileServices(first).typeChecker).toBeDefined();

		second[Symbol.dispose]();
		expect(getFileServices(first).sourceFile.fileName).toBe("/repo/first.ts");
		first[Symbol.dispose]();
		expect(getFileServices(first).program).toBeDefined();
		factory[Symbol.dispose]?.();
		expect(() => getFileServices(first).program).toThrow("disposed");
	});

	it("reads updated source text when a prepared file changes before it is recreated", () => {
		const host = createVFSLinterHost({ caseSensitive: true, cwd: "/repo" });
		host.vfsUpsertFile("/repo/index.ts", "export const value = 1;");
		const factory = typescriptLanguage.createFileFactory(host);
		factory.prepareFiles?.(["/repo/index.ts"]);
		const first = factory.createFile({
			filePath: "/repo/index.ts",
			filePathAbsolute: "/repo/index.ts",
			sourceText: "export const value = 1;",
		});
		expect(getFileServices(first).sourceFile.text).toBe(
			"export const value = 1;",
		);
		first[Symbol.dispose]();

		host.vfsUpsertFile("/repo/index.ts", "export const value = 2;");
		factory.prepareFiles?.(["/repo/index.ts"]);
		const second = factory.createFile({
			filePath: "/repo/index.ts",
			filePathAbsolute: "/repo/index.ts",
			sourceText: "export const value = 2;",
		});

		expect(getFileServices(second).sourceFile.text).toBe(
			"export const value = 2;",
		);
		second[Symbol.dispose]();
		factory[Symbol.dispose]?.();
	});

	it("updates a repeated target file after a zero-active-file gap", () => {
		const host = createVFSLinterHost({ caseSensitive: true, cwd: "/repo" });
		host.vfsUpsertFile(
			"/repo/index.ts",
			'location.href = "javascript:void(0)";',
		);
		const factory = typescriptLanguage.createFileFactory(host);
		const first = factory.createFile({
			filePath: "/repo/index.ts",
			filePathAbsolute: "/repo/index.ts",
			sourceText: 'location.href = "javascript:void(0)";',
		});
		expect(getFileServices(first).sourceFile.statements[0]?.kind).toBe(
			SyntaxKind.ExpressionStatement,
		);
		first[Symbol.dispose]();

		host.vfsUpsertFile("/repo/index.ts", "export const value = 2;");
		const second = factory.createFile({
			filePath: "/repo/index.ts",
			filePathAbsolute: "/repo/index.ts",
			sourceText: "export const value = 2;",
		});
		expect(getFileServices(second).sourceFile.text).toContain("value = 2");
		expect(getFileServices(second).sourceFile.statements[0]?.kind).toBe(
			SyntaxKind.VariableStatement,
		);
		second[Symbol.dispose]();
		factory[Symbol.dispose]?.();
	});

	it("updates created, changed, and deleted auxiliary project files", () => {
		const host = createVFSLinterHost({ caseSensitive: true, cwd: "/repo" });
		host.vfsUpsertFile("/repo/index.ts", 'import "./auxiliary";');
		const factory = typescriptLanguage.createFileFactory(host);
		const createTarget = () =>
			factory.createFile({
				filePath: "/repo/index.ts",
				filePathAbsolute: "/repo/index.ts",
				sourceText: 'import "./auxiliary";',
			});
		const first = createTarget();
		expect(
			getFileServices(first).program.getSourceFile("/repo/auxiliary.ts"),
		).toBeUndefined();
		first[Symbol.dispose]();

		host.vfsUpsertFile("/repo/auxiliary.ts", "export const value = 1;");
		const second = createTarget();
		expect(
			getFileServices(second).program.getSourceFile("/repo/auxiliary.ts")?.text,
		).toContain("value = 1");
		second[Symbol.dispose]();

		host.vfsUpsertFile("/repo/auxiliary.ts", "export const value = 2;");
		const third = createTarget();
		expect(
			getFileServices(third).program.getSourceFile("/repo/auxiliary.ts")?.text,
		).toContain("value = 2");
		third[Symbol.dispose]();

		host.vfsDeleteFile("/repo/auxiliary.ts");
		const fourth = createTarget();
		expect(
			getFileServices(fourth).program.getSourceFile("/repo/auxiliary.ts"),
		).toBeUndefined();
		fourth[Symbol.dispose]();
		factory[Symbol.dispose]?.();
	});

	it("marks reports as syntax when they come from parsing and semantic otherwise", () => {
		const host = createVFSLinterHost({ caseSensitive: true, cwd: "/repo" });
		const sourceText = "const a: string = 1;\ntry {}";
		host.vfsUpsertFile("/repo/index.ts", sourceText);
		using factory = typescriptLanguage.createFileFactory(host) as Disposable &
			LanguageFileFactory;
		using file = factory.createFile({
			filePath: "/repo/index.ts",
			filePathAbsolute: "/repo/index.ts",
			sourceText,
		});

		const reports = (file.getLanguageReports?.(host) ?? []).map(
			({ code, kind }) => ({ code, kind }),
		);

		expect(reports.filter(({ kind }) => kind === "syntax")).toEqual([
			{ code: "TS1472", kind: "syntax" },
		]);
		expect(reports).toContainEqual({ code: "TS2322", kind: "semantic" });
	});
});

describe(throwUnknownLanguageExtension, () => {
	it("suggests the matching Flint plugin", () => {
		expect(() => throwUnknownLanguageExtension("file.vue")).toThrow(
			"Cannot process file.vue. Did you install & import @flint.fyi/vue?",
		);
	});

	it("reports an unknown extension", () => {
		expect(() => throwUnknownLanguageExtension("file.unknown")).toThrow(
			"Cannot process file.unknown. Unknown extension.",
		);
	});
});
