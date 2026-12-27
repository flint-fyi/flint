import { afterEach, describe, expect, it, vi, type MockInstance } from "vitest";

import { writeToCache } from "../cache/writeToCache.ts";
import { createVFSLinterHost } from "../host/createVFSLinterHost.ts";
import { createLanguage } from "../languages/createLanguage.ts";
import { getFileVisitorSubscriptions } from "../languages/groupFileVisitors.ts";
import { RuleCreator } from "../rules/RuleCreator.ts";
import type { ProcessedConfigDefinition } from "../types/configs.ts";
import type { VFSLinterHost } from "../types/host.ts";
import type { LintResults } from "../types/linting.ts";
import { LintSession } from "./LintSession.ts";
import { lintSessionWithCache } from "./lintSessionWithCache.ts";

const aPath = "/root/a.ts";
const bPath = "/root/b.ts";
const cPath = "/root/c.ts";
const cacheLocation = "/root/cache.json";
const configFilePath = "/root/flint.config.ts";
const dictionaryPath = "/root/cspell.json";

describe(lintSessionWithCache, () => {
	afterEach(() => {
		vi.restoreAllMocks();
	});

	it("re-lints cached dependents of a changed file", async () => {
		const { clock, host, lint, visited } = createTestProject();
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
		const { clock, host, lint, visited } = createTestProject();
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
		const { configDefinition, host } = createTestProject();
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
		const { clock, globalFilePaths, host, lint, visited } = createTestProject();
		await lint();
		clock.mockReturnValue(2000);
		globalFilePaths.add(bPath);
		host.vfsUpsertFile(bPath, "b2");
		visited.length = 0;

		const results = await lint();

		expect(visited.toSorted()).toEqual([aPath, bPath, cPath]);
		expect(results.cached && Array.from(results.cached.keys())).toEqual([]);
	});
});

function createTestProject(): {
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
					for (const subscription of getFileVisitorSubscriptions(
						enter,
						"text",
					) ?? []) {
						subscription(about.sourceText);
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
	const configDefinition: ProcessedConfigDefinition = {
		filePath: configFilePath,
		use: [{ files: ["a.ts", "b.ts", "c.ts"], rules: [rule] }],
	};

	host.vfsUpsertFile(configFilePath, "");
	// Cache config validation currently looks up this relative path.
	host.vfsUpsertFile("package.json", "{}");
	host.vfsUpsertFile(aPath, "a1");
	host.vfsUpsertFile(bPath, "b1");
	host.vfsUpsertFile(cPath, "c1");
	host.vfsUpsertFile(dictionaryPath, JSON.stringify({ words: [] }));

	async function lint(): Promise<LintResults> {
		using session = await LintSession.create(configDefinition, host);
		const results = await lintSessionWithCache(session, configFilePath, host, {
			cacheLocation,
		});
		await writeToCache(host, configFilePath, results, cacheLocation);
		return results;
	}

	return { clock, configDefinition, globalFilePaths, host, lint, visited };
}
