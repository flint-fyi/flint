import { createProjectService } from "@typescript-eslint/project-service";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { createVFSLinterHost, type VFSLinterHost } from "@flint.fyi/core";

import { createTypeScriptServerHost } from "./createTypeScriptServerHost.ts";
import { createRuleTesterTSConfig } from "./utils/createRuleTesterTSConfig.ts";

const root = "/virtual";

function createAccessError(syscall: string): Error {
	return Object.assign(new Error("permission denied"), {
		code: "EACCES",
		syscall,
	});
}

describe(createTypeScriptServerHost, () => {
	let host: VFSLinterHost;

	beforeEach(() => {
		host = createVFSLinterHost({ caseSensitive: true, cwd: root });

		for (const [fileName, content] of Object.entries(
			createRuleTesterTSConfig(),
		)) {
			host.vfsUpsertFile(`${root}/${fileName}`, content);
		}

		host.vfsUpsertFile(
			`${root}/src/index.ts`,
			'import { value } from "./nested/value.ts";\nexport const doubled = value * 2;\n',
		);
		host.vfsUpsertFile(
			`${root}/src/nested/value.ts`,
			"export const value = 1;\n",
		);
		host.vfsUpsertFile(`${root}/src/styles.css`, "");
		host.vfsUpsertFile(`${root}/node_modules/ignored/index.ts`, "");
	});

	function failToReadNestedDirectory(syscall: string): void {
		const readDirectorySync = host.readDirectorySync.bind(host);
		vi.spyOn(host, "readDirectorySync").mockImplementation((directoryPath) => {
			if (directoryPath === `${root}/src/nested`) {
				throw createAccessError(syscall);
			}
			return readDirectorySync(directoryPath);
		});
	}

	it("answers file system queries from the host", () => {
		const serverHost = createTypeScriptServerHost(host);

		expect(serverHost.useCaseSensitiveFileNames).toBe(true);
		expect(serverHost.getCurrentDirectory()).toBe(root);
		expect(serverHost.fileExists("src/index.ts")).toBe(true);
		expect(serverHost.directoryExists(`${root}/src/nested`)).toBe(true);
		expect(serverHost.readFile(`${root}/src/nested/value.ts`)).toBe(
			"export const value = 1;\n",
		);
		expect(serverHost.getDirectories(root)).toEqual(["node_modules", "src"]);
	});

	it("matches directory contents without a Node file system", () => {
		const serverHost = createTypeScriptServerHost(host);

		expect(
			serverHost.readDirectory(
				root,
				[".ts"],
				["**/node_modules/**"],
				["src/**/*"],
				undefined,
			),
		).toEqual([`${root}/src/index.ts`, `${root}/src/nested/value.ts`]);
	});

	it("treats missing directories as empty", () => {
		const serverHost = createTypeScriptServerHost(host);

		expect(serverHost.getDirectories(`${root}/missing`)).toEqual([]);
		expect(
			serverHost.readDirectory(
				`${root}/missing`,
				[".ts"],
				undefined,
				["**/*"],
				undefined,
			),
		).toEqual([]);
	});

	it("treats a directory as empty when the host cannot read it", () => {
		failToReadNestedDirectory("scandir");
		const serverHost = createTypeScriptServerHost(host);

		expect(serverHost.getDirectories(`${root}/src/nested`)).toEqual([]);
		expect(serverHost.readDirectory(`${root}/src`, [".ts"])).toEqual([
			`${root}/src/index.ts`,
		]);
	});

	it("throws when the host cannot read one entry of a directory", () => {
		failToReadNestedDirectory("stat");
		const serverHost = createTypeScriptServerHost(host);

		expect(() => serverHost.getDirectories(`${root}/src/nested`)).toThrow(
			"permission denied",
		);
	});

	it("treats paths as missing when the host cannot access them", () => {
		const throwAccessError = (): never => {
			throw createAccessError("stat");
		};
		vi.spyOn(host, "fileTypeSync").mockImplementation(throwAccessError);
		vi.spyOn(host, "getFileTouchTimeSync").mockImplementation(throwAccessError);
		vi.spyOn(host, "readFileSync").mockImplementation(throwAccessError);
		const serverHost = createTypeScriptServerHost(host);

		expect(serverHost.directoryExists(`${root}/src`)).toBe(false);
		expect(serverHost.fileExists(`${root}/src/index.ts`)).toBe(false);
		expect(serverHost.getDirectories(`${root}/src`)).toEqual([]);
		expect(serverHost.getModifiedTime?.(`${root}/src/index.ts`)).toBe(
			undefined,
		);
		expect(serverHost.readDirectory(`${root}/src`)).toEqual([]);
		expect(serverHost.readFile(`${root}/src/index.ts`)).toBe(undefined);
	});

	it("serves a project service from the host alone", () => {
		const { service } = createProjectService({
			host: createTypeScriptServerHost(host),
		});
		const filePath = `${root}/src/index.ts`;

		service.openClientFile(filePath);

		const scriptInfo = service.getScriptInfo(filePath);
		const project =
			scriptInfo && service.getDefaultProjectForFile(scriptInfo.fileName, true);
		const program = project?.getLanguageService(true).getProgram();

		expect(program?.getSourceFile(filePath)?.text).toContain("doubled");
		expect(program?.getSourceFile(`${root}/src/nested/value.ts`)).toBeDefined();
	});
});
