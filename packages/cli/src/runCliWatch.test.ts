import path from "node:path";

import { afterEach, describe, expect, it, vi } from "vitest";

import {
	createLanguage,
	createVFSLinterHost,
	getFileVisitorSubscriptions,
	LintSession,
	maximumFixIterations,
	RuleCreator,
	writeToCache,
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
	});

	it.each([
		{
			affected: ["a.txt"],
			change: "/root/content.dependency",
			global: false,
			warm: false,
		},
		{
			affected: ["a.txt"],
			change: "/root/content.dependency",
			global: false,
			warm: true,
		},
		{
			affected: ["a.txt", "b.txt"],
			change: "/root/a.txt",
			global: true,
			warm: false,
		},
		{
			affected: ["a.txt", "b.txt"],
			change: "/root/a.txt",
			global: true,
			warm: true,
		},
		{
			affected: [],
			change: "/root/tsconfig.unrelated.json",
			global: false,
			warm: false,
		},
		{
			affected: [],
			change: "/root/tsconfig.unrelated.json",
			global: false,
			warm: true,
		},
	])(
		"relints $affected for $change after a warm start: $warm",
		async ({ affected, change, global, warm }) => {
			const project = createTestProject({
				contentDependency: "/root/content.dependency",
				global,
			});
			vi.mocked(loadConfigDefinition).mockResolvedValue(
				project.configDefinition,
			);
			if (warm) {
				using session = await LintSession.create(
					project.configDefinition,
					project.host,
				);
				await session.lint();
				await writeToCache(
					project.host,
					project.configDefinition.filePath,
					session.getResults(),
					project.configDefinition.cacheLocation,
				);
				project.visitedFilePaths.length = 0;
			}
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
							if (++renderCount === 1) {
								project.visitedFilePaths.length = 0;
								project.host.vfsUpsertFile(change, "updated");
								return;
							}
							finalFileCount = context.lintResults.allFileResults.size;
							quit?.();
						},
					}) satisfies Renderer,
				values,
				[],
			);
			expect(renderCount).toBe(2);
			expect(
				project.visitedFilePaths.map((filePath) => path.basename(filePath)),
			).toEqual(affected);
			expect(finalFileCount).toBe(2);
		},
	);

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

	it("rebuilds the lint session after the config file changes", async () => {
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
								path.join(project.root, "flint.config.ts"),
								"export default {};",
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

	it("rebuilds the lint session after each install", async () => {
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

						if (renderCount < 3) {
							project.host.vfsUpsertFile(
								path.join(project.root, "node_modules/.package-lock.json"),
								`{"install":${renderCount}}`,
							);
						} else {
							quit?.();
						}
					},
				}) satisfies Renderer,
			values,
			[],
		);

		expect(loadConfigDefinition).toHaveBeenCalledTimes(3);
	});

	it("relints dependents of a changed dependency without rebuilding", async () => {
		const project = createTestProject({ dependencies: ["tsconfig.json"] });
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
								path.join(project.root, "tsconfig.json"),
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

		expect(loadConfigDefinition).toHaveBeenCalledTimes(1);
		expect(project.visitedFilePaths).toEqual([
			project.aPath,
			project.bPath,
			project.aPath,
			project.bPath,
		]);
	});

	it.each([
		["a changed dependency", { dependencies: ["/shared/tsconfig.base.json"] }],
		[
			"a created missing dependency",
			{ missingDependencies: ["/shared/tsconfig.base.json"] },
		],
	])("relints dependents of %s outside cwd", async (_description, impacts) => {
		const project = createTestProject(impacts);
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
							project.host.vfsUpsertFile("/shared/tsconfig.base.json", "{}");
						} else {
							quit?.();
						}
					},
				}) satisfies Renderer,
			values,
			[],
		);

		expect(loadConfigDefinition).toHaveBeenCalledTimes(1);
		expect(project.visitedFilePaths).toEqual([
			project.aPath,
			project.bPath,
			project.aPath,
			project.bPath,
		]);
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
	contentDependency,
	dependencies = [],
	fixText,
	global,
	missingDependencies = [],
	watchedFilePath,
}: {
	appendFixText?: string;
	contentDependency?: string;
	dependencies?: string[];
	fixText?: string;
	global?: boolean;
	missingDependencies?: string[];
	watchedFilePath?: string;
} = {}) {
	const root = "/root";
	const aPath = path.posix.join(root, "a.txt");
	const bPath = path.posix.join(root, "b.txt");
	const host = createVFSLinterHost({ caseSensitive: true, cwd: root });
	vi.spyOn(host, "getRepositoryRoot").mockReturnValue(root);
	host.vfsUpsertFile(aPath, global ? "global-a1" : "a1");
	host.vfsUpsertFile(bPath, "b1");
	host.vfsUpsertFile("flint.config.ts", "");
	host.vfsUpsertFile("package.json", "{}");
	if (contentDependency) {
		host.vfsUpsertFile(contentDependency, "original");
	}
	const visitedFilePaths: string[] = [];
	const visitedSourceTexts: string[] = [];
	const watchedFileEvents: LinterHostFileWatcherEvent[] = [];
	const createFileFactory = vi.fn((factoryHost: LinterHost) => {
		if (watchedFilePath) {
			factoryHost.watchFileSync(
				watchedFilePath,
				(event) => watchedFileEvents.push(event),
				{ ignoredPaths: [] },
			);
		}

		return {
			createFile(data: FileAboutData) {
				return {
					about: data,
					getFileCacheImpacts: () => ({
						dependencies:
							data.filePath === aPath && contentDependency
								? [...dependencies, contentDependency]
								: dependencies,
						isGlobalDependency: data.sourceText.startsWith("global"),
						missingDependencies,
					}),
					runFileVisitors: ({
						enter,
					}: GroupedFileVisitors<TestNodes, object>) => {
						for (const { services, visitor } of getFileVisitorSubscriptions(
							enter,
							"file",
						) ?? []) {
							visitor(data, services);
						}
					},
					services: {},
				};
			},
		};
	});
	const language = createLanguage<TestNodes>({
		about: { name: "Test" },
		createFileFactory,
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
		createFileFactory,
		host,
		root,
		visitedFilePaths,
		visitedSourceTexts,
		watchedFileEvents,
	};
}
