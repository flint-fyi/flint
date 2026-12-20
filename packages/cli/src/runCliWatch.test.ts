import path from "node:path";

import { afterEach, describe, expect, it, vi } from "vitest";

import {
	createLanguage,
	createVFSLinterHost,
	getFileVisitorSubscriptions,
	maximumFixIterations,
	RuleCreator,
	type FileAboutData,
	type GroupedFileVisitors,
	type LinterHost,
	type LinterHostFileWatcherEvent,
	type ProcessedConfigDefinition,
} from "@flint.fyi/core";

import { loadConfigDefinition } from "./loadConfigDefinition.ts";
import type { OptionsValues } from "./options.ts";
import type { Renderer, RendererContext } from "./renderers/types.ts";
import { runCliWatch } from "./runCliWatch.ts";

vi.mock("./loadConfigDefinition.ts", () => ({
	loadConfigDefinition: vi.fn(),
}));

interface TestNodes {
	file: FileAboutData;
}

const values = {
	"skip-formatting": true,
	watch: true,
} as OptionsValues;

describe(runCliWatch, () => {
	afterEach(() => {
		vi.mocked(loadConfigDefinition).mockReset();
		vi.restoreAllMocks();
	});

	it("reuses a lint session for ordinary file changes", async () => {
		const project = createTestProject();
		vi.mocked(loadConfigDefinition).mockResolvedValue(project.configDefinition);
		const renderContexts: RendererContext[] = [];
		let quit: (() => void) | undefined;

		await runCliWatch(
			project.host,
			"flint.config.ts",
			() =>
				({
					announce: vi.fn(),
					onQuit(callback) {
						quit = callback;
					},
					render(context) {
						renderContexts.push(context);

						if (renderContexts.length === 1) {
							project.host.vfsUpsertFile(project.aPath, "a2");
						} else {
							quit?.();
						}
					},
				}) satisfies Renderer,
			values,
			[],
		);

		expect(project.createFileFactory).toHaveBeenCalledTimes(1);
		expect(project.visitedFilePaths).toEqual([
			project.aPath,
			project.bPath,
			project.aPath,
		]);
		expect(renderContexts).toHaveLength(2);
		expect(renderContexts[1]?.lintResults.allFileResults.size).toBe(2);
	});

	it("rebuilds the lint session after a file is added", async () => {
		const project = createTestProject();
		vi.mocked(loadConfigDefinition).mockResolvedValue(project.configDefinition);
		let quit: (() => void) | undefined;
		let renderCount = 0;
		let finalFileCount = 0;

		await runCliWatch(
			project.host,
			"flint.config.ts",
			() =>
				({
					announce: vi.fn(),
					onQuit(callback) {
						quit = callback;
					},
					render(context) {
						renderCount += 1;
						finalFileCount = context.lintResults.allFileResults.size;

						if (renderCount === 1) {
							project.host.vfsUpsertFile(
								path.join(project.root, "c.txt"),
								"c1",
							);
						} else {
							quit?.();
						}
					},
				}) satisfies Renderer,
			values,
			[],
		);

		expect(project.createFileFactory).toHaveBeenCalledTimes(2);
		expect(loadConfigDefinition).toHaveBeenCalledTimes(2);
		expect(finalFileCount).toBe(3);
	});

	it("only lints uncached files after rebuilding the lint session", async () => {
		const project = createTestProject();
		vi.mocked(loadConfigDefinition).mockResolvedValue(project.configDefinition);
		const cPath = path.posix.join(project.root, "c.txt");
		let quit: (() => void) | undefined;
		let renderCount = 0;

		await runCliWatch(
			project.host,
			"flint.config.ts",
			() =>
				({
					announce: vi.fn(),
					onQuit(callback) {
						quit = callback;
					},
					render() {
						renderCount += 1;

						if (renderCount === 1) {
							project.host.vfsUpsertFile(cPath, "c1");
						} else {
							quit?.();
						}
					},
				}) satisfies Renderer,
			values,
			[],
		);

		expect(project.visitedFilePaths).toEqual([
			project.aPath,
			project.bPath,
			cPath,
		]);
	});

	it("rebuilds the lint session after a structural file changes", async () => {
		const project = createTestProject();
		vi.mocked(loadConfigDefinition).mockResolvedValue(project.configDefinition);
		let quit: (() => void) | undefined;
		let renderCount = 0;

		await runCliWatch(
			project.host,
			"flint.config.ts",
			() =>
				({
					announce: vi.fn(),
					onQuit(callback) {
						quit = callback;
					},
					render() {
						renderCount += 1;

						if (renderCount === 1) {
							project.host.vfsUpsertFile(
								path.join(project.root, "package.json"),
								"{}",
							);
						} else {
							quit?.();
						}
					},
				}) satisfies Renderer,
			values,
			[],
		);

		expect(loadConfigDefinition).toHaveBeenCalledTimes(2);
		expect(renderCount).toBe(2);
	});

	it("reuses the lint session after a directory of only ignored paths is created", async () => {
		const project = createTestProject();
		vi.mocked(loadConfigDefinition).mockResolvedValue(project.configDefinition);
		const nodeModulesPath = path.posix.join(project.root, "node_modules");
		project.host.vfsUpsertFile(
			path.posix.join(nodeModulesPath, ".cache/flint.json"),
			"{}",
		);
		const watchDirectorySync = vi.spyOn(project.host, "watchDirectorySync");
		let quit: (() => void) | undefined;
		let renderCount = 0;

		await runCliWatch(
			project.host,
			"flint.config.ts",
			() =>
				({
					announce: vi.fn(),
					onQuit(callback) {
						quit = callback;
					},
					render() {
						renderCount += 1;

						if (renderCount === 1) {
							const cwdWatcherCall = watchDirectorySync.mock.calls.find(
								([directoryPath, , options]) =>
									directoryPath === project.root && options.recursive,
							);
							cwdWatcherCall?.[1](nodeModulesPath);
							project.host.vfsUpsertFile(project.aPath, "a2");
						} else {
							quit?.();
						}
					},
				}) satisfies Renderer,
			values,
			[],
		);

		expect(loadConfigDefinition).toHaveBeenCalledTimes(1);
		expect(renderCount).toBe(2);
	});

	it("prints the error and keeps watching when a lint session can't be created", async () => {
		const project = createTestProject();
		const error = new Error("Could not create a session.");
		const consoleError = vi.spyOn(console, "error").mockImplementation(() => {
			project.host.vfsUpsertFile(project.aPath, "a2");
		});
		project.getCacheKey.mockImplementationOnce(() => {
			throw error;
		});
		vi.mocked(loadConfigDefinition).mockResolvedValue(project.configDefinition);
		let quit: (() => void) | undefined;

		await runCliWatch(
			project.host,
			"flint.config.ts",
			() =>
				({
					announce: vi.fn(),
					onQuit(callback) {
						quit = callback;
					},
					render() {
						quit?.();
					},
				}) satisfies Renderer,
			values,
			[],
		);

		expect(consoleError.mock.calls).toEqual([[error]]);
		expect(project.visitedSourceTexts).toEqual(["a2", "b1"]);
	});

	it("prints the error and lints every file again when a file can't be linted", async () => {
		const project = createTestProject();
		const error = new Error("Could not create a file.");
		const consoleError = vi.spyOn(console, "error").mockImplementation(() => {
			project.host.vfsUpsertFile(project.aPath, "a2");
		});
		project.createFile.mockImplementationOnce(() => {
			throw error;
		});
		vi.mocked(loadConfigDefinition).mockResolvedValue(project.configDefinition);
		const dispose = vi.fn();
		let quit: (() => void) | undefined;

		await runCliWatch(
			project.host,
			"flint.config.ts",
			() =>
				({
					announce: vi.fn(),
					dispose,
					onQuit(callback) {
						quit = callback;
					},
					render() {
						quit?.();
					},
				}) satisfies Renderer,
			values,
			[],
		);

		expect(consoleError.mock.calls).toEqual([[error]]);
		expect(dispose).toHaveBeenCalledBefore(consoleError);
		expect(project.visitedSourceTexts).toEqual(["a2", "b1"]);
	});

	it("lints every file again when a run fails after an earlier one completed", async () => {
		const project = createTestProject();
		vi.mocked(loadConfigDefinition).mockResolvedValue(project.configDefinition);
		vi.spyOn(console, "error").mockImplementation(() => {
			project.host.vfsUpsertFile(project.bPath, "b2");
		});
		let quit: (() => void) | undefined;
		let renderCount = 0;

		await runCliWatch(
			project.host,
			"flint.config.ts",
			() =>
				({
					announce: vi.fn(),
					onQuit(callback) {
						quit = callback;
					},
					render() {
						renderCount += 1;

						if (renderCount === 1) {
							project.createFile.mockImplementationOnce(() => {
								throw new Error("Could not create a file.");
							});
							// The cache only notices changes made after the millisecond it was
							// written in.
							setTimeout(() => {
								project.host.vfsUpsertFile(project.aPath, "a2");
							}, 10);
						} else {
							quit?.();
						}
					},
				}) satisfies Renderer,
			values,
			[],
		);

		expect(project.visitedSourceTexts).toEqual(["a1", "b1", "a2", "b2"]);
	});

	it("starts another run when a file that isn't linted made the last one fail", async () => {
		const project = createTestProject();
		const helperPath = path.posix.join(project.root, "helper.json");
		project.host.vfsUpsertFile(helperPath, "broken 0");
		for (const text of ["broken 0", "broken 1"]) {
			project.createFile.mockImplementationOnce(() => {
				expect(project.host.readFileSync(helperPath)).toBe(text);
				throw new Error("The helper is broken.");
			});
		}
		vi.mocked(loadConfigDefinition).mockResolvedValue(project.configDefinition);
		const helperTexts = ["broken 1", "fixed"];
		vi.spyOn(console, "error").mockImplementation(() => {
			const helperText = helperTexts.shift();
			if (helperText) {
				project.host.vfsUpsertFile(helperPath, helperText);
			}
		});
		let quit: (() => void) | undefined;

		await runCliWatch(
			project.host,
			"flint.config.ts",
			() =>
				({
					announce: vi.fn(),
					onQuit(callback) {
						quit = callback;
					},
					render() {
						quit?.();
					},
				}) satisfies Renderer,
			values,
			[],
		);

		expect(project.visitedSourceTexts).toEqual(["a1", "b1"]);
	});

	it("keeps ignoring the cache when the run that should have ignored it fails", async () => {
		const project = createTestProject();
		vi.mocked(loadConfigDefinition).mockResolvedValue(project.configDefinition);
		let quit: (() => void) | undefined;
		const watch = (options: OptionsValues): Promise<void> =>
			runCliWatch(
				project.host,
				"flint.config.ts",
				() =>
					({
						announce: vi.fn(),
						onQuit(callback) {
							quit = callback;
						},
						render() {
							quit?.();
						},
					}) satisfies Renderer,
				options,
				[],
			);

		await watch(values);
		project.visitedSourceTexts.length = 0;
		vi.spyOn(console, "error").mockImplementation(() => {
			project.host.vfsUpsertFile(project.aPath, "a2");
		});
		project.createFile.mockImplementationOnce(() => {
			throw new Error("Could not create a file.");
		});
		await watch({ ...values, "cache-ignore": true });

		expect(project.visitedSourceTexts).toEqual(["a2", "b1"]);
	});

	it("doesn't start another run for its own cache file when runs fail after writing it", async () => {
		const project = createTestProject();
		vi.mocked(loadConfigDefinition).mockResolvedValue(project.configDefinition);
		vi.spyOn(console, "error").mockReturnValue(undefined);
		let renderCount = 0;

		await runCliWatch(
			project.host,
			"flint.config.ts",
			() =>
				({
					announce: vi.fn(),
					onQuit(callback) {
						if (!renderCount) {
							setTimeout(callback, 600);
						}
					},
					render() {
						renderCount += 1;
						throw new Error("Could not render.");
					},
				}) satisfies Renderer,
			{
				...values,
				"cache-location": path.posix.join(project.root, "cache.json"),
			},
			[],
		);

		expect(renderCount).toBe(1);
	});

	it("caches results under the languages' cache key when a language has one", async () => {
		const project = createTestProject();
		project.getCacheKey.mockReturnValue("key");
		vi.mocked(loadConfigDefinition).mockResolvedValue(project.configDefinition);
		const cachePath = path.posix.join(project.root, "cache.json");
		let quit: (() => void) | undefined;

		await runCliWatch(
			project.host,
			"flint.config.ts",
			() =>
				({
					announce: vi.fn(),
					onQuit(callback) {
						quit = callback;
					},
					render() {
						quit?.();
					},
				}) satisfies Renderer,
			{ ...values, "cache-location": cachePath },
			[],
		);

		expect(
			JSON.parse(project.host.readFileSync(cachePath) ?? ""),
		).toHaveProperty("languagesCacheKey", "Test: key");
	});

	it("serves language file watchers from the cwd watcher", async () => {
		const project = createTestProject({ watchedFilePath: "/root/b.txt" });
		vi.mocked(loadConfigDefinition).mockResolvedValue(project.configDefinition);
		const hostWatchFileSync = vi.spyOn(project.host, "watchFileSync");
		let quit: (() => void) | undefined;
		let renderCount = 0;

		await runCliWatch(
			project.host,
			"flint.config.ts",
			() =>
				({
					announce: vi.fn(),
					onQuit(callback) {
						quit = callback;
					},
					render() {
						renderCount += 1;

						if (renderCount === 1) {
							project.host.vfsUpsertFile(project.bPath, "b2");
						} else {
							quit?.();
						}
					},
				}) satisfies Renderer,
			values,
			[],
		);

		expect(hostWatchFileSync).not.toHaveBeenCalled();
		expect(project.watchedFileEvents).toEqual(["changed"]);
	});

	it("serves language file watchers outside cwd from the host", async () => {
		const outsidePath = "/outside/shared.txt";
		const project = createTestProject({ watchedFilePath: outsidePath });
		vi.mocked(loadConfigDefinition).mockResolvedValue(project.configDefinition);
		const hostWatchFileSync = vi.spyOn(project.host, "watchFileSync");
		let quit: (() => void) | undefined;
		let renderCount = 0;

		await runCliWatch(
			project.host,
			"flint.config.ts",
			() =>
				({
					announce: vi.fn(),
					onQuit(callback) {
						quit = callback;
					},
					render() {
						renderCount += 1;

						if (renderCount === 1) {
							project.host.vfsUpsertFile(outsidePath, "shared");
							project.host.vfsUpsertFile(project.bPath, "b2");
						} else {
							quit?.();
						}
					},
				}) satisfies Renderer,
			values,
			[],
		);

		expect(hostWatchFileSync).toHaveBeenCalledOnce();
		expect(project.watchedFileEvents).toEqual(["created"]);
	});

	it("applies fixes and re-lints changed files", async () => {
		const project = createTestProject({ fixText: "fixed" });
		vi.mocked(loadConfigDefinition).mockResolvedValue(project.configDefinition);
		let quit: (() => void) | undefined;

		await runCliWatch(
			project.host,
			"flint.config.ts",
			() =>
				({
					announce: vi.fn(),
					onQuit(callback) {
						quit = callback;
					},
					render() {
						quit?.();
						return Promise.resolve();
					},
				}) satisfies Renderer,
			{ ...values, fix: true },
			[],
		);

		expect(project.host.readFileSync(project.aPath)).toBe("fixed");
		expect(project.visitedFilePaths).toEqual([
			project.aPath,
			project.bPath,
			project.aPath,
		]);
	});

	it("lints the fixed files once more after the last fix iteration", async () => {
		const project = createTestProject({ appendFixText: "!" });
		vi.mocked(loadConfigDefinition).mockResolvedValue(project.configDefinition);
		let quit: (() => void) | undefined;

		await runCliWatch(
			project.host,
			"flint.config.ts",
			() =>
				({
					announce: vi.fn(),
					onQuit(callback) {
						quit = callback;
					},
					render() {
						quit?.();
						return Promise.resolve();
					},
				}) satisfies Renderer,
			{ ...values, fix: true },
			[],
		);

		const fixedText = `a1${"!".repeat(maximumFixIterations)}`;

		expect(project.host.readFileSync(project.aPath)).toBe(fixedText);
		expect(
			project.visitedFilePaths.filter((filePath) => filePath === project.aPath),
		).toHaveLength(maximumFixIterations + 1);
		expect(project.visitedSourceTexts.at(-1)).toBe(fixedText);
	});
});

function createTestProject({
	appendFixText,
	fixText,
	watchedFilePath,
}: {
	appendFixText?: string;
	fixText?: string;
	watchedFilePath?: string;
} = {}) {
	const root = "/root";
	const aPath = path.posix.join(root, "a.txt");
	const bPath = path.posix.join(root, "b.txt");
	const host = createVFSLinterHost({ caseSensitive: true, cwd: root });
	host.vfsUpsertFile(aPath, "a1");
	host.vfsUpsertFile(bPath, "b1");
	host.vfsUpsertFile("flint.config.ts", "");
	host.vfsUpsertFile("package.json", "{}");
	const visitedFilePaths: string[] = [];
	const visitedSourceTexts: string[] = [];
	const watchedFileEvents: LinterHostFileWatcherEvent[] = [];
	const getCacheKey = vi.fn<() => string | undefined>();
	const createFile = vi.fn((data: FileAboutData) => {
		return {
			about: data,
			runFileVisitors: ({ enter }: GroupedFileVisitors<TestNodes>) => {
				for (const subscription of getFileVisitorSubscriptions(enter, "file") ??
					[]) {
					subscription(data);
				}
			},
			services: {},
		};
	});
	const createFileFactory = vi.fn((factoryHost: LinterHost) => {
		if (watchedFilePath) {
			factoryHost.watchFileSync(
				watchedFilePath,
				(event) => watchedFileEvents.push(event),
				{ ignoredPaths: [] },
			);
		}

		return {
			createFile,
		};
	});
	const language = createLanguage<TestNodes>({
		about: { name: "Test" },
		createFileFactory,
		getCacheKey,
	});
	const rule = new RuleCreator({
		docs: (ruleId) => `https://example.com/${ruleId}`,
		pluginId: "test",
		presets: [],
	}).createRule(language, {
		about: {
			description: "Test.",
			id: "test",
		},
		messages: {
			found: {
				primary: "Found.",
				secondary: [],
				suggestions: [],
			},
		},
		setup(context) {
			return {
				visitors: {
					file(file) {
						visitedFilePaths.push(file.filePath);
						visitedSourceTexts.push(file.sourceText);
						if (appendFixText && file.filePath === aPath) {
							context.report({
								fix: {
									range: {
										begin: file.sourceText.length,
										end: file.sourceText.length,
									},
									text: appendFixText,
								},
								message: "found",
								range: { begin: 0, end: file.sourceText.length },
							});
						}
						if (
							fixText &&
							file.filePath === aPath &&
							file.sourceText !== fixText
						) {
							context.report({
								fix: {
									range: { begin: 0, end: file.sourceText.length },
									text: fixText,
								},
								message: "found",
								range: { begin: 0, end: file.sourceText.length },
							});
						}
					},
				},
			};
		},
	});
	const configDefinition: ProcessedConfigDefinition = {
		filePath: "flint.config.ts",
		use: [
			{
				files: ["*.txt"],
				rules: [rule],
			},
		],
	};

	return {
		aPath,
		bPath,
		configDefinition,
		createFile,
		createFileFactory,
		getCacheKey,
		host,
		root,
		visitedFilePaths,
		visitedSourceTexts,
		watchedFileEvents,
	};
}
