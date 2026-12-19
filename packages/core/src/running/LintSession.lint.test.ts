import { afterEach, describe, expect, it, vi, type MockInstance } from "vitest";

import { readFromCache } from "../cache/readFromCache.ts";
import { writeToCache } from "../cache/writeToCache.ts";
import { createVFSLinterHost } from "../host/createVFSLinterHost.ts";
import { createLanguage } from "../languages/createLanguage.ts";
import { getFileVisitorSubscriptions } from "../languages/groupFileVisitors.ts";
import { RuleCreator } from "../rules/RuleCreator.ts";
import type { ProcessedConfigDefinition } from "../types/configs.ts";
import type { LinterHost, VFSLinterHost } from "../types/host.ts";
import type { LintResults } from "../types/linting.ts";
import { LintSession } from "./LintSession.ts";

const aPath = "/root/a.ts";
const bPath = "/root/b.ts";
const cPath = "/root/c.ts";
const cacheLocation = "/root/cache.json";
const configFilePath = "/root/flint.config.ts";
const dictionaryPath = "/root/cspell.json";

const ruleCreator = new RuleCreator({
	docs: (ruleId) => `https://example.com/${ruleId}`,
	pluginId: "test",
	presets: [],
});

describe("LintSession.lint", () => {
	afterEach(() => {
		vi.restoreAllMocks();
	});

	it("retains each result's lint time when writing a later session checkpoint", async () => {
		const clock = vi.spyOn(Date, "now").mockReturnValue(1000);
		const host = createVFSLinterHost({ caseSensitive: true, cwd: "/root" });
		const language = createLanguage<object>({
			about: { name: "test" },
			createFileFactory: () => ({
				createFile: (about) => ({
					about,
					getLanguageReports: () => [
						{ kind: "syntax", text: about.sourceText },
					],
					runFileVisitors() {
						/* Diagnostics provide the observable results. */
					},
					services: {},
				}),
			}),
		});
		const config = {
			filePath: "/root/flint.config.js",
			use: [
				{
					files: ["*.txt"],
					rules: [
						ruleCreator.createRule(language, {
							about: { description: "Test.", id: "test" },
							messages: {},
							setup: () => ({}),
						}),
					],
				},
			],
		};
		host.vfsUpsertFile(config.filePath, "");
		host.vfsUpsertFile("/root/a.txt", "a1");
		host.vfsUpsertFile("/root/b.txt", "b1");
		using session = await LintSession.create(config, host);
		await session.lintFiles(session.allFilePaths);
		clock.mockReturnValue(2000);
		host.vfsUpsertFile("/root/b.txt", "b2");
		await session.lintChangedFiles(["/root/a.txt"]);
		const snapshot = session.getResults();
		clock.mockReturnValue(3000);
		await writeToCache(host, config.filePath, snapshot, undefined);
		const restored = await lintAndWriteCache(config, host);
		expect(new Set(restored.cached?.keys())).toEqual(new Set(["/root/a.txt"]));
		expect(restored.allFileResults.get("/root/b.txt")?.languageReports).toEqual(
			[{ kind: "syntax", text: "b2" }],
		);
		expect(snapshot.allFileResults.get("/root/b.txt")?.languageReports).toEqual(
			[{ kind: "syntax", text: "b1" }],
		);
	});

	it("finishes checkpoint restoration for matched files with no enabled rules", async () => {
		const host = createVFSLinterHost({ caseSensitive: true, cwd: "/root" });
		const config = {
			filePath: "/root/flint.config.js",
			use: [{ files: ["*.txt"], rules: [] }],
		};
		host.vfsUpsertFile(config.filePath, "");
		host.vfsUpsertFile("/root/a.txt", "a1");
		await lintAndWriteCache(config, host, {});
		expect(
			(await lintAndWriteCache(config, host, {})).allFileResults.size,
		).toBe(0);
	});

	it("counts only rules with matched files", async () => {
		const host = createVFSLinterHost({ caseSensitive: true, cwd: "/root" });
		const language = createLanguage<{ text: string }>({
			about: { name: "test" },
			createFileFactory: () => ({
				createFile: (about) => ({
					about,
					runFileVisitors({ enter }): void {
						for (const { services, visitor } of getFileVisitorSubscriptions(
							enter,
							"text",
						) ?? []) {
							visitor(about.sourceText, services);
						}
					},
					services: {},
				}),
			}),
		});
		const createRule = (id: string) =>
			ruleCreator.createRule(language, {
				about: { description: "Test rule.", id },
				messages: {},
				setup() {
					return;
				},
			});
		const config = {
			filePath: "/root/flint.config.ts",
			use: [
				{ files: ["*.ts"], rules: [createRule("matched")] },
				{ files: ["*.missing"], rules: [createRule("unmatched")] },
			],
		};
		host.vfsUpsertFile(config.filePath, "");
		host.vfsUpsertFile("/root/a.ts", "");

		const results = await lintAndWriteCache(config, host, {
			ignoreCache: true,
		});

		expect(results.ruleCount).toBe(1);
	});

	it("re-lints a file that changed while it was being linted", async () => {
		const clock = vi.spyOn(Date, "now").mockReturnValue(1000);
		const host = createVFSLinterHost({ caseSensitive: true, cwd: "/root" });
		const filePath = "/root/a.ts";
		const visited: string[] = [];
		const language = createLanguage<{ text: string }>({
			about: { name: "test" },
			createFileFactory: () => ({
				createFile: (about) => ({
					about,
					runFileVisitors({ enter }): void {
						visited.push(about.sourceText);
						for (const { services, visitor } of getFileVisitorSubscriptions(
							enter,
							"text",
						) ?? []) {
							visitor(about.sourceText, services);
						}
					},
					services: {},
				}),
			}),
		});
		const rule = ruleCreator.createRule(language, {
			about: { description: "Edit the file mid-lint.", id: "edit" },
			messages: {},
			setup: () => ({
				visitors: {
					text(text): void {
						if (text !== "before") {
							return;
						}
						clock.mockReturnValue(2000);
						host.vfsUpsertFile(filePath, "after");
						clock.mockReturnValue(3000);
					},
				},
			}),
		});
		const config = {
			filePath: "/root/flint.config.ts",
			use: [{ files: ["a.ts"], rules: [rule] }],
		};
		const options = { cacheLocation: "/root/cache.json" };
		host.vfsUpsertFile(config.filePath, "");
		host.vfsUpsertFile("package.json", "{}");
		host.vfsUpsertFile(filePath, "before");

		await lintAndWriteCache(config, host, options);
		clock.mockReturnValue(4000);
		const rerun = await lintAndWriteCache(config, host, options);

		expect(visited).toEqual(["before", "after"]);
		expect(rerun.cached?.has(filePath)).toBe(false);
	});

	it("writes the cache only when a file was linted or deleted since it was read", async () => {
		vi.spyOn(Date, "now").mockReturnValue(1000);
		const host = createVFSLinterHost({ caseSensitive: true, cwd: "/root" });
		const language = createLanguage<{ text: string }>({
			about: { name: "test" },
			createFileFactory: () => ({
				createFile: (about) => ({
					about,
					runFileVisitors(): void {
						return;
					},
					services: {},
				}),
			}),
		});
		const rule = ruleCreator.createRule(language, {
			about: { description: "Test rule.", id: "test" },
			messages: {},
			setup() {
				return;
			},
		});
		const config = {
			filePath: "/root/flint.config.ts",
			use: [{ files: ["*.ts"], rules: [rule] }],
		};
		const options = { cacheLocation: "/root/cache.json" };
		host.vfsUpsertFile(config.filePath, "");
		host.vfsUpsertFile("package.json", "{}");
		host.vfsUpsertFile("/root/a.ts", "");
		host.vfsUpsertFile("/root/b.ts", "");
		await lintAndWriteCache(config, host, options);
		const writeFile = vi.spyOn(host, "writeFile");

		await lintAndWriteCache(config, host, options);
		expect(writeFile).not.toHaveBeenCalled();

		host.vfsDeleteFile("/root/b.ts");
		await lintAndWriteCache(config, host, options);
		expect(writeFile).toHaveBeenCalledOnce();
	});

	it.each(["changed", "deleted", "introduced", "stopped"])(
		"re-lints unrelated files when a global declaration is %s after a cache hit",
		async (change) => {
			const clock = vi.spyOn(Date, "now").mockReturnValue(1000);
			const host = createVFSLinterHost({ caseSensitive: true, cwd: "/root" });
			const globalPath = "/root/global.d.ts";
			const unrelatedPath = "/root/unrelated.ts";
			const initialDeclaration =
				change === "introduced" ? "export {};" : "declare const value: string;";
			const finalDeclaration =
				change === "stopped" ? "export {};" : "declare const value: number;";
			const visited: string[] = [];
			const language = createLanguage<{ text: string }>({
				about: { name: "test" },
				createFileFactory: () => ({
					createFile: (about) => ({
						about,
						getFileCacheImpacts: () => ({
							dependencies: [],
							isGlobalDependency:
								about.filePath === globalPath &&
								about.sourceText.startsWith("declare"),
						}),
						runFileVisitors({ enter }): void {
							visited.push(about.filePath);
							for (const { services, visitor } of getFileVisitorSubscriptions(
								enter,
								"text",
							) ?? []) {
								visitor(about.sourceText, services);
							}
						},
						services: {},
					}),
				}),
			});
			const rule = ruleCreator.createRule(language, {
				about: { description: "Report the global declaration", id: "test" },
				messages: {
					global: {
						primary: "Global: {{ declaration }}",
						secondary: ["This declaration applies to every file."],
						suggestions: ["Check the global declaration."],
					},
				},
				setup: (context) => ({
					visitors: {
						text(): void {
							context.report({
								data: {
									declaration: host.readFileSync(globalPath) ?? "missing",
								},
								message: "global",
								range: { begin: 0, end: 1 },
							});
						},
					},
				}),
			});
			const config = {
				filePath: "/root/flint.config.ts",
				use: [{ files: ["global.d.ts", "unrelated.ts"], rules: [rule] }],
			};
			const options = { cacheLocation: "/root/cache.json" };
			host.vfsUpsertFile(config.filePath, "");
			host.vfsUpsertFile(globalPath, initialDeclaration);
			host.vfsUpsertFile(unrelatedPath, "value;");

			const initial = await lintAndWriteCache(config, host, options);
			expect(visited).toContain(unrelatedPath);
			expect(initial.allFileResults.get(unrelatedPath)?.dependencies).toEqual(
				new Set(),
			);
			expect(
				initial.allFileResults.get(unrelatedPath)?.reports[0]?.data,
			).toEqual({
				declaration: initialDeclaration,
			});
			visited.length = 0;
			clock.mockReturnValue(2000);

			const unchanged = await lintAndWriteCache(config, host, options);
			expect(visited).toEqual([]);
			expect(unchanged.cached?.has(globalPath)).toBe(true);
			expect(unchanged.cached?.has(unrelatedPath)).toBe(true);
			expect(
				unchanged.allFileResults.get(unrelatedPath)?.reports[0]?.data,
			).toEqual({ declaration: initialDeclaration });
			clock.mockReturnValue(3000);
			if (change === "deleted") {
				host.vfsDeleteFile(globalPath);
			} else {
				host.vfsUpsertFile(globalPath, finalDeclaration);
			}

			const changed = await lintAndWriteCache(config, host, options);
			expect(visited).toContain(unrelatedPath);
			expect(
				changed.allFileResults.get(unrelatedPath)?.reports[0]?.data,
			).toEqual({
				declaration: change === "deleted" ? "missing" : finalDeclaration,
			});
		},
	);

	it("re-lints cached dependents of a changed file", async () => {
		const { clock, host, lint, visited } = createCachedProject();
		await lint();
		clock.mockReturnValue(2000);
		host.vfsUpsertFile(bPath, "b2");
		visited.length = 0;

		const results = await lint();

		expect(visited.toSorted()).toEqual([aPath, bPath]);
		expect(results.cached && Array.from(results.cached.keys())).toEqual([
			cPath,
		]);
		expect(results.allFileResults.get(aPath)?.reports[0]?.data).toEqual({
			text: "a1",
		});
	});

	it("re-lints cached files after a rule dependency changes", async () => {
		const { clock, host, lint, visited } = createCachedProject();
		await lint();
		clock.mockReturnValue(2000);
		host.vfsUpsertFile(dictionaryPath, JSON.stringify({ words: ["a1"] }));
		visited.length = 0;

		const results = await lint();

		expect(visited.toSorted()).toEqual([aPath, bPath, cPath]);
		expect(results.allFileResults.get(aPath)?.reports).toEqual([]);
		expect(results.allFileResults.get(bPath)?.reports).toHaveLength(1);
	});

	it("re-lints session files after a rule dependency changes", async () => {
		const { configDefinition, host } = createCachedProject();
		using session = await LintSession.create(configDefinition, host);
		await session.lintFiles(session.allFilePaths);
		host.vfsUpsertFile(dictionaryPath, JSON.stringify({ words: ["a1"] }));

		expect(session.hasDependents(dictionaryPath)).toBe(true);

		const results = await session.lintChangedFiles([dictionaryPath]);

		expect(Array.from(results.keys()).toSorted()).toEqual([
			aPath,
			bPath,
			cPath,
		]);
		expect(results.get(aPath)?.reports).toEqual([]);
	});

	it("re-lints every file when a changed file becomes a global dependency", async () => {
		const { clock, globalFilePaths, host, lint, visited } =
			createCachedProject();
		await lint();
		clock.mockReturnValue(2000);
		globalFilePaths.add(bPath);
		host.vfsUpsertFile(bPath, "b2");
		visited.length = 0;

		const results = await lint();

		expect(visited.toSorted()).toEqual([aPath, bPath, cPath]);
		expect(results.cached && Array.from(results.cached.keys())).toEqual([]);
	});
	it.each(["/root/a.ts", "/root/dependency.json"])(
		"re-lints a file when %s changes while the file is linted",
		async (editedPath) => {
			const host = createVFSLinterHost({ caseSensitive: true, cwd: "/root" });
			const dependencyPath = "/root/dependency.json";
			const visited: string[] = [];
			const language = createLanguage<{ text: string }>({
				about: { name: "test" },
				createFileFactory: (fileHost) => ({
					createFile: (about) => {
						const dependencyText = fileHost.readFileSync(dependencyPath);
						return {
							about,
							getFileCacheImpacts: () => ({
								dependencies: [dependencyPath],
								isGlobalDependency: false,
							}),
							runFileVisitors({ enter }): void {
								visited.push(about.filePath);
								if (visited.length === 1) {
									host.vfsUpsertFile(editedPath, "edited during linting");
								}
								for (const { services, visitor } of getFileVisitorSubscriptions(
									enter,
									"text",
								) ?? []) {
									visitor(`${about.sourceText}${dependencyText}`, services);
								}
							},
							services: {},
						};
					},
				}),
			});
			const rule = ruleCreator.createRule(language, {
				about: { description: "Test rule.", id: "test" },
				messages: {},
				setup: () => ({
					visitors: {
						text(): void {
							return;
						},
					},
				}),
			});
			const config = {
				filePath: configFilePath,
				use: [{ files: ["a.ts"], rules: [rule] }],
			};
			host.vfsUpsertFile(config.filePath, "");
			host.vfsUpsertFile(aPath, "a");
			host.vfsUpsertFile(dependencyPath, "{}");

			await lintAndWriteCache(config, host, { cacheLocation });
			await lintAndWriteCache(config, host, { cacheLocation });
			await lintAndWriteCache(config, host, { cacheLocation });

			expect(visited).toEqual([aPath, aPath]);
		},
	);
});

function createCachedProject(): {
	clock: MockInstance<() => number>;
	configDefinition: ProcessedConfigDefinition;
	globalFilePaths: Set<string>;
	host: VFSLinterHost;
	lint: () => Promise<LintResults>;
	visited: string[];
} {
	const clock = vi.spyOn(Date, "now").mockReturnValue(1000);
	const host = createVFSLinterHost({ caseSensitive: true, cwd: "/root" });
	const globalFilePaths = new Set<string>();
	const visited: string[] = [];
	const language = createLanguage<{ text: string }>({
		about: { name: "test" },
		createFileFactory: () => ({
			createFile: (about) => ({
				about,
				getFileCacheImpacts: () => ({
					dependencies: about.filePath === aPath ? [bPath] : [],
					isGlobalDependency: globalFilePaths.has(about.filePath),
				}),
				runFileVisitors({ enter }): void {
					visited.push(about.filePath);
					for (const { services, visitor } of getFileVisitorSubscriptions(
						enter,
						"text",
					) ?? []) {
						visitor(about.sourceText, services);
					}
				},
				services: {},
			}),
		}),
	});
	const rule = new RuleCreator({
		docs: (ruleId) => `https://example.com/${ruleId}`,
		pluginId: "test",
		presets: [],
	}).createRule(language, {
		about: { description: "Report the file text.", id: "test" },
		messages: {
			text: {
				primary: "Text: {{ text }}",
				secondary: ["The file text."],
				suggestions: ["Check the file text."],
			},
		},
		async setup(context) {
			const dictionary = JSON.parse(
				(await context.host.readFile(dictionaryPath)) ?? "{}",
			) as { words?: string[] };

			return {
				dependencies: ["cspell.json"],
				visitors: {
					text(text): void {
						if (dictionary.words?.includes(text)) {
							return;
						}

						context.report({
							data: { text },
							message: "text",
							range: { begin: 0, end: 1 },
						});
					},
				},
			};
		},
	});
	const configDefinition = {
		filePath: configFilePath,
		use: [{ files: ["a.ts", "b.ts", "c.ts"], rules: [rule] }],
	};

	host.vfsUpsertFile(configFilePath, "");
	host.vfsUpsertFile(aPath, "a1");
	host.vfsUpsertFile(bPath, "b1");
	host.vfsUpsertFile(cPath, "c1");
	host.vfsUpsertFile(dictionaryPath, JSON.stringify({ words: [] }));

	async function lint(): Promise<LintResults> {
		return await lintAndWriteCache(configDefinition, host, { cacheLocation });
	}

	return { clock, configDefinition, globalFilePaths, host, lint, visited };
}

async function lintAndWriteCache(
	configDefinition: ProcessedConfigDefinition,
	host: LinterHost,
	options: { cacheLocation?: string; ignoreCache?: boolean } = {},
): Promise<LintResults> {
	const cacheLocation = options.cacheLocation || configDefinition.cacheLocation;
	using session = await LintSession.create(configDefinition, host);
	const results = await session.lint({
		checkpoint: options.ignoreCache
			? undefined
			: await readFromCache(
					host,
					session.allFilePaths,
					configDefinition.filePath,
					cacheLocation,
				),
	});
	await writeToCache(host, configDefinition.filePath, results, cacheLocation);
	return results;
}
