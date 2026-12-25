import type {
	createProjectService,
	CreateProjectServiceSettings,
} from "@typescript-eslint/project-service";
import { join } from "pathe";
import type ts from "typescript";
import { describe, expect, it, vi } from "vitest";

import {
	createVFSLinterHost,
	type LinterHost,
	type LinterHostFileWatcherEvent,
} from "@flint.fyi/core";
import { nullThrows } from "@flint.fyi/utils";

import {
	throwUnknownLanguageExtension,
	typescriptLanguage,
} from "./language.ts";

const projectServices = vi.hoisted(() => [] as ts.server.ProjectService[]);

vi.mock("@typescript-eslint/project-service", async (importOriginal) => {
	const original = await importOriginal<{
		createProjectService: typeof createProjectService;
	}>();

	return {
		...original,
		createProjectService(settings?: CreateProjectServiceSettings) {
			const result = original.createProjectService(settings);
			projectServices.push(result.service);
			return result;
		},
	};
});

const aPath = "/root/a.ts";
const bPath = "/root/b.ts";

describe("typescriptLanguage", () => {
	it("closes remaining open client files when the factory is disposed", () => {
		const { factory, service } = createTestFactory();
		const closeClientFile = vi.spyOn(service, "closeClientFile");
		const openClientFile = vi.spyOn(service, "openClientFile");

		const aFile = factory.createFile(
			createAboutData(aPath, "export const a = 1;"),
		);
		factory.createFile(createAboutData(bPath, "export const b = 1;"));

		aFile[Symbol.dispose]();
		factory[Symbol.dispose]?.();

		expect(openClientFile.mock.calls).toEqual([
			[aPath, "export const a = 1;"],
			[bPath, "export const b = 1;"],
		]);
		expect(closeClientFile.mock.calls).toEqual([[aPath], [bPath]]);
	});

	it("reapplies the default tsconfig to inferred projects when it changes", () => {
		const { factory, fileWatchers, service } = createTestFactory();
		const setCompilerOptionsForInferredProjects = vi.spyOn(
			service,
			"setCompilerOptionsForInferredProjects",
		);
		const onDefaultProjectChange = nullThrows(
			fileWatchers.get(join(process.cwd(), "tsconfig.json")),
			"Expected the default tsconfig to be watched",
		);

		onDefaultProjectChange("deleted");
		expect(setCompilerOptionsForInferredProjects).not.toHaveBeenCalled();

		onDefaultProjectChange("changed");
		expect(
			setCompilerOptionsForInferredProjects,
		).toHaveBeenCalledExactlyOnceWith(
			expect.objectContaining({ noEmit: true }),
		);

		factory[Symbol.dispose]?.();
	});

	it("reads updated source text when a changed file is recreated before file watchers fire", () => {
		const { factory, vfs } = createTestFactory();

		const first = factory.createFile(
			createAboutData(aPath, "export const a = 1;"),
		);
		expect(first).toMatchObject({
			services: { sourceFile: { text: "export const a = 1;" } },
		});
		first[Symbol.dispose]();

		vfs.vfsUpsertFile(aPath, "export const a = 2;");
		const second = factory.createFile(
			createAboutData(aPath, "export const a = 2;"),
		);

		expect(second).toMatchObject({
			services: { sourceFile: { text: "export const a = 2;" } },
		});
	});

	it("marks parse diagnostics as syntax reports and others as semantic reports", () => {
		const { factory, vfs } = createTestFactory();
		const sourceText = "const a: string = 1;\ntry {}";
		vfs.vfsUpsertFile(aPath, sourceText);
		using file = factory.createFile(createAboutData(aPath, sourceText));

		const reports = (file.getLanguageReports?.(vfs) ?? []).map(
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

function createAboutData(filePathAbsolute: string, sourceText: string) {
	return {
		filePath: filePathAbsolute,
		filePathAbsolute,
		sourceText,
	};
}

function createTestFactory() {
	const vfs = createVFSLinterHost({ caseSensitive: true, cwd: "/root" });
	vfs.vfsUpsertFile(
		"/root/tsconfig.json",
		JSON.stringify({ files: ["a.ts", "b.ts"] }),
	);
	vfs.vfsUpsertFile(aPath, "export const a = 1;");
	vfs.vfsUpsertFile(bPath, "export const b = 1;");

	const fileWatchers = new Map<
		string,
		(event: LinterHostFileWatcherEvent) => void
	>();
	const hostWithoutWatchers: LinterHost = {
		...vfs,
		watchDirectorySync: () => ({
			[Symbol.dispose]: vi.fn(),
		}),
		watchFileSync(filePathAbsolute, callback) {
			fileWatchers.set(filePathAbsolute, callback);
			return { [Symbol.dispose]: vi.fn() };
		},
	};
	const factory = typescriptLanguage.createFileFactory(hostWithoutWatchers);

	return {
		factory,
		fileWatchers,
		service: nullThrows(
			projectServices.at(-1),
			"Expected the factory to create a project service",
		),
		vfs,
	};
}
