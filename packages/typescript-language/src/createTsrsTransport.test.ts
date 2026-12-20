import { execFileSync } from "node:child_process";
import { once } from "node:events";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { setFlagsFromString } from "node:v8";
import { runInNewContext } from "node:vm";
import { Worker } from "node:worker_threads";

import { serverFS, type FileSystemCallbacks } from "tsrs/fs";
import tsrsPackage from "tsrs/package.json" with { type: "json" };
import { API, ModuleKind, type Program, type Type } from "tsrs/sync";
import { describe, expect, it } from "vitest";

import { nullThrows } from "@flint.fyi/utils";

import { createTsrsTransport } from "./createTsrsTransport.ts";
import type * as AST from "./types/ast.ts";

const fileName = "/repo/index.ts";

function createAPI(overrides?: Partial<FileSystemCallbacks>): API {
	return new API({
		fs: createFileSystem(overrides),
		transport: createTsrsTransport({ caseSensitive: true, cwd: "/repo" }),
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

	it("decodes names when they aren't ASCII", () => {
		const api = createAPI({
			fileExists: () => true,
			readFile: () => "export {};",
		});
		const program = api.createProgram(["/repo/é✨.ts"], { noLib: true });

		expect(program.getSourceFileNames()).toEqual(["/repo/é✨.ts"]);

		api.close();
	});

	it("frees answers when callbacks have more to give", () => {
		setFlagsFromString("--expose-gc");
		const collectGarbage = runInNewContext("gc") as () => void;
		const rootFiles = Array.from(
			{ length: 100 },
			(_, index) => `/repo/${index}.ts`,
		);
		const heapSizes: number[] = [];
		const api = createAPI({
			fileExists: () => true,
			readFile: () => {
				collectGarbage();
				heapSizes.push(process.memoryUsage().heapUsed);
				return `/* ${"-".repeat(100_000)} */ export {};`;
			},
		});

		api.createProgram(rootFiles, { noLib: true });

		expect(heapSizes.length).toBeGreaterThanOrEqual(rootFiles.length);
		expect(Math.max(...heapSizes) - Math.min(...heapSizes)).toBeLessThan(
			2_000_000,
		);

		api.close();
	});

	it("finds no file when its callback returns undefined", () => {
		const api = createAPI({ readFile: () => undefined });

		expect(createProgram(api).getSourceFile(fileName)).toBeUndefined();

		api.close();
	});

	it("throws the callback's own error when a callback throws", () => {
		const error = new TypeError("The disk is on fire.");
		const api = createAPI({
			readFile: () => {
				throw error;
			},
		});

		expect(() => createProgram(api)).toThrow(error);
		expect(api.parseCommandLine([]).errors).toEqual([]);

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

	it("rejects a request when a checker waits for its callback", () => {
		// Without the rejection, this would never end, and only a process can be
		// stopped then.
		const output = execFileSync(
			process.execPath,
			[
				fileURLToPath(
					new URL("test/askInCallback.testProcess.ts", import.meta.url),
				),
			],
			{ encoding: "utf8", killSignal: "SIGKILL", timeout: 20_000 },
		);

		expect(output).toBe(
			"tsrs can't be asked anything while it waits for a callback\n",
		);
	});

	it("rejects another session's request when the thread pool may wait for a callback", () => {
		const errors: unknown[] = [];
		const inner = createAPI();
		const outer = createAPI({
			readFile: () => {
				try {
					createProgram(inner);
				} catch (error) {
					errors.push(error);
				}
				return "export {};";
			},
		});

		createProgram(outer);

		expect(errors[0]).toMatchObject({
			message: "tsrs can't be asked anything while it waits for a callback",
		});
		expect(createProgram(inner).getSourceFileNames()).toEqual([fileName]);

		inner.close();
		outer.close();
	});

	it("answers another session when a checker waits for a callback", () => {
		let onFileExists: (() => void) | undefined;
		const openProgram = () => {
			const api = createAPI({
				fileExists: (requested) => {
					onFileExists?.();
					return requested === "/repo/index.mts";
				},
				readFile: () => 'import { other } from "./other"; other;',
			});
			const snapshot = api.createSnapshot({
				createPrograms: [
					{
						compilerOptions: { module: ModuleKind.NodeNext, noLib: true },
						rootFiles: ["/repo/index.mts"],
					},
				],
			});
			const { checker, program } = nullThrows(
				snapshot.getProjects()[0],
				"The snapshot should have a project.",
			);
			const [, statement] = nullThrows(
				program.getSourceFile("/repo/index.mts"),
				"The program should have the file.",
			).statements;
			return {
				api,
				// The checker looks for a file to suggest the extension of.
				getType: () =>
					checker.getTypeAtLocation(
						(statement as AST.ExpressionStatement).expression,
					),
			};
		};
		const inner = openProgram();
		const outer = openProgram();
		let innerType: Type | undefined;
		onFileExists = () => {
			onFileExists = undefined;
			innerType = inner.getType();
		};

		const outerType = outer.getType();

		expect(innerType?.isErrorType()).toBe(true);
		expect(outerType.isErrorType()).toBe(true);

		inner.api.close();
		outer.api.close();
	});

	it("loads a program in a batch when its files come from callbacks", () => {
		const api = createAPI({
			fileExists: () => true,
			readFile: () => "export {};",
		});
		// tsrs's thread pool only reads files when there are several.
		const rootFiles = ["/repo/first.ts", "/repo/second.ts"];
		const [snapshot] = api.batch(
			api.createSnapshot.gen({
				createPrograms: [{ compilerOptions: { noLib: true }, rootFiles }],
			}),
		);

		expect(snapshot.operation.createdPrograms[0].getSourceFileNames()).toEqual(
			rootFiles,
		);

		api.close();
	});

	it("finishes a request when its callback closes the session", () => {
		const transport = createTsrsTransport({
			caseSensitive: true,
			cwd: "/repo",
		});
		const api = new API({
			fs: createFileSystem({
				readFile: () => {
					transport.close();
					return undefined;
				},
			}),
			transport,
		});

		expect(api.readConfigFile("/repo/tsconfig.json").error).toBeDefined();
		expect(() => createProgram(api)).toThrow("this tsrs session is closed");
	});

	it("rejects requests when its client closed it", () => {
		const transport = createTsrsTransport({
			caseSensitive: true,
			cwd: "/repo/../repo/",
		});

		expect(JSON.parse(transport.requestSync("initialize", "null"))).toEqual(
			expect.objectContaining({ currentDirectory: "/repo" }),
		);
		transport.close();

		expect(() => transport.requestSync("initialize", "null")).toThrow(
			"this tsrs session is closed",
		);
	});

	it.skipIf(process.platform === "win32")(
		"keeps one thread when many sessions were opened and closed",
		() => {
			const countThreads = () =>
				execFileSync(
					"ps",
					process.platform === "darwin"
						? ["-M", String(process.pid)]
						: ["-L", "-p", String(process.pid)],
				)
					.toString()
					.split("\n").length;
			const openAndClose = () => {
				const api = createAPI();
				createProgram(api);
				api.close();
			};
			openAndClose();
			const initialThreads = countThreads();

			for (let index = 0; index < 100; index += 1) {
				openAndClose();
			}

			expect(countThreads()).toBeLessThan(initialThreads + 10);
		},
	);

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

	it("stops a worker when it is terminated during a callback", async () => {
		const worker = new Worker(
			new URL("test/blockInCallback.testWorker.ts", import.meta.url),
		);
		const messages: unknown[] = [];
		const answering = once(worker, "message");
		worker.on("message", (message: unknown) => {
			messages.push(message);
		});
		await answering;

		await worker.terminate();

		expect(messages).toEqual(["answering a callback"]);
	});

	it("runs the same tsrs as its client when both are up to date", () => {
		expect(
			readFileSync(
				new URL("../tsrs-binding/Cargo.toml", import.meta.url),
				"utf8",
			).match(/(?<=^tsrs_\w+ = "=).+(?=")/gm),
		).toEqual(Array.from({ length: 5 }, () => tsrsPackage.version));
	});
});
