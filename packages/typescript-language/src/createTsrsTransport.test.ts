import { once } from "node:events";
import { readFileSync } from "node:fs";
import { Worker } from "node:worker_threads";

import { serverFS, type FileSystemCallbacks } from "tsrs/fs";
import tsrsPackage from "tsrs/package.json" with { type: "json" };
import { API, type Program } from "tsrs/sync";
import { describe, expect, it } from "vitest";

import { nullThrows } from "@flint.fyi/utils";

import { createTsrsTransport } from "./createTsrsTransport.ts";

const fileName = "/repo/index.ts";

function createAPI(overrides?: Partial<FileSystemCallbacks>): API {
	return new API({
		fs: createFileSystem(overrides),
		transport: createTsrsTransport({ cwd: "/repo" }),
	});
}

function createFileSystem(
	overrides: Partial<FileSystemCallbacks> = {},
): FileSystemCallbacks {
	return {
		directoryExists: serverFS.useOS,
		fileExists: (requested) => requested === fileName,
		getAccessibleEntries: serverFS.useOS,
		readFile: (requested) =>
			requested === fileName ? "export const value = 'é✨';" : undefined,
		realpath: serverFS.identity,
		removeFile: serverFS.noop,
		stat: serverFS.useOS,
		writeFile: serverFS.noop,
		...overrides,
	};
}

function createProgram(api: API): Program {
	return api.createProgram([fileName], { noLib: true });
}

describe(createTsrsTransport, () => {
	it("serves files from callbacks when the client has a file system", () => {
		const api = createAPI();

		expect(createProgram(api).getSourceFile(fileName)?.text).toBe(
			"export const value = 'é✨';",
		);

		api.close();
	});

	it("has TypeScript's library files when the client's file system doesn't", () => {
		const api = createAPI();

		expect(
			api
				.createProgram([fileName], { lib: ["lib.es2025.d.ts"] })
				.getGlobalDiagnostics(),
		).toEqual([]);

		api.close();
	});

	it("lists directories from callbacks when a config includes a large tree", () => {
		const directories = Array.from({ length: 12 }, (_, index) => `d${index}`);
		const api = createAPI({
			directoryExists: () => true,
			getAccessibleEntries: (directory) => ({
				directories: directory.split("/").length < 5 ? directories : [],
				files: ["index.ts"],
				symlinks: [],
			}),
			readFile: () => '{ "include": ["**/*.ts"] }',
		});

		expect(api.parseConfigFile("/repo/tsconfig.json").fileNames).toHaveLength(
			1 + 12 + 12 ** 2 + 12 ** 3,
		);

		api.close();
	});

	it("reports the error when a callback throws", () => {
		const api = createAPI({
			readFile: () => {
				throw new Error("The disk is on fire.");
			},
		});

		expect(() => createProgram(api)).toThrow("The disk is on fire.");

		api.close();
	});

	it("rejects a request when it is made from a callback", () => {
		const errors: unknown[] = [];
		const api: API = createAPI({
			readFile: () => {
				try {
					api.parseConfigFile("/repo/tsconfig.json");
				} catch (error) {
					errors.push(error);
				}
				return "export {};";
			},
		});

		createProgram(api);

		expect(errors[0]).toMatchObject({
			message: "tsrs can't be asked anything while it waits for a callback",
		});

		api.close();
	});

	it("answers another session when it is asked from a callback", () => {
		const files = new Map([
			["/repo/index.ts", 'import { a } from "a"; export const b = a();'],
			["/repo/node_modules/a/b.d.ts", "export interface B {}"],
			[
				"/repo/node_modules/a/index.d.ts",
				'import { B } from "./b"; export declare function a(): B;',
			],
			["/repo/node_modules/a/package.json", '{ "name": "a" }'],
			["/repo/package.json", '{ "dependencies": { "a": "1" } }'],
		]);
		let onRealpath: (() => void) | undefined;
		const openProgram = () => {
			const api = createAPI({
				directoryExists: (directory) =>
					files.keys().some((file) => file.startsWith(`${directory}/`)),
				fileExists: (requested) => files.has(requested),
				readFile: (requested) => files.get(requested),
				realpath: (requested) => {
					onRealpath?.();
					return requested;
				},
			});
			const program = api.createProgram([fileName], {
				declaration: true,
				noLib: true,
			});
			// Requests in a batch run on this thread, and these ask for real paths.
			return {
				api,
				getDiagnostics: () =>
					api.batch(program.getDeclarationDiagnostics.gen(fileName)),
			};
		};
		const inner = openProgram();
		const outer = openProgram();
		const innerDiagnostics: unknown[] = [];
		onRealpath = () => {
			onRealpath = undefined;
			innerDiagnostics.push(inner.getDiagnostics());
		};

		const outerDiagnostics = outer.getDiagnostics();

		expect(innerDiagnostics).toEqual([outerDiagnostics]);

		inner.api.close();
		outer.api.close();
	});

	it("keeps answering when a request panicked", () => {
		const api = createAPI();
		const snapshot = api.createSnapshot({
			openFiles: [fileName],
			userPreferences: { indentSize: -1 },
		});
		const { languageService, program } = nullThrows(
			snapshot.getDefaultProjectForFile(fileName),
			"The file should have a project.",
		);
		const sourceFile = nullThrows(
			program.getSourceFile(fileName),
			"The project should have the file.",
		);
		const formatNode = languageService.formatNodeForInsertion;

		// These run on the session's thread and on this one.
		expect(() => formatNode(sourceFile, fileName, 0)).toThrow(/^panic: /);
		expect(() => api.batch(formatNode.gen(sourceFile, fileName, 0))).toThrow(
			/^panic: /,
		);
		expect(program.getSyntacticDiagnostics(fileName)).toEqual([]);

		api.close();
	});

	it("checks deeply nested code when JavaScript's stack is too small for it", () => {
		const depth = 100_000;
		const api = createAPI({
			readFile: (requested) =>
				requested === fileName
					? `export const value = ${"(".repeat(depth)}1${")".repeat(depth)};`
					: undefined,
		});

		const program = createProgram(api);

		// These run on the session's thread and on this one.
		expect(program.getSemanticDiagnostics(fileName)).toEqual([]);
		expect(api.batch(program.getSuggestionDiagnostics.gen(fileName))).toEqual([
			[],
		]);

		api.close();
	});

	it("answers on several threads when they run at once", async () => {
		const workers = Array.from(
			{ length: 3 },
			() =>
				new Worker(
					new URL("test/useTsrsTransport.testWorker.ts", import.meta.url),
				),
		);

		const results = await Promise.all(
			workers.map(async (worker) => {
				const exited = once(worker, "exit");
				const [text] = (await once(worker, "message")) as [string];
				const [exitCode] = (await exited) as [number];
				return { exitCode, text };
			}),
		);

		expect(results).toEqual(
			workers.map(() => ({ exitCode: 0, text: "export const value = 1;" })),
		);
	});

	it("runs the same tsrs as its client when both are up to date", () => {
		expect(
			readFileSync(
				new URL("../tsrs-binding/Cargo.toml", import.meta.url),
				"utf8",
			).match(/(?<=^tsrs_\w+ = "=).+(?=")/gm),
		).toEqual(Array.from({ length: 4 }, () => tsrsPackage.version));
	});
});
