import { mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

import { afterEach, describe, expect, it, vi } from "vitest";

import { normalizePath } from "@flint.fyi/utils";

import { createDiskBackedLinterHost } from "../host/createDiskBackedLinterHost.ts";
import { createLanguage } from "../languages/createLanguage.ts";
import {
	getFileVisitorSubscriptions,
	type GroupedFileVisitors,
} from "../languages/groupFileVisitors.ts";
import { RuleCreator } from "../rules/RuleCreator.ts";
import type { ProcessedConfigDefinition } from "../types/configs.ts";
import type { LinterHost } from "../types/host.ts";
import type { FileAboutData } from "../types/languages.ts";
import { HostLintSession } from "./LintSession.ts";

interface TestNodes {
	Root: { filePath: string };
}

interface TestServices {
	sourceText: string;
}

const tempDirectories: string[] = [];

describe(HostLintSession, () => {
	afterEach(async () => {
		await Promise.all(
			tempDirectories
				.splice(0)
				.map((dir) => rm(dir, { force: true, recursive: true })),
		);
	});

	it("reuses language factories across repeated subset linting", async () => {
		const { configDefinition, createFileFactory, host, root } =
			await createTestProject();
		using session = await HostLintSession.create(configDefinition, host);

		await session.lintFiles([path.posix.join(root, "a.txt")]);
		await session.lintFiles([path.posix.join(root, "b.txt")]);

		expect(createFileFactory).toHaveBeenCalledTimes(1);
	});

	it("only replaces stored results for requested files", async () => {
		const { configDefinition, host, root } = await createTestProject();
		using session = await HostLintSession.create(configDefinition, host);
		const aPath = path.posix.join(root, "a.txt");
		const bPath = path.posix.join(root, "b.txt");

		await session.lintFiles(session.allFilePaths);
		await writeFile(aPath, "a2");

		const results = await session.lintFiles([aPath]);

		expect(Array.from(results.keys())).toEqual([aPath]);
		expect(session.storedResults.get(aPath)?.languageReports).toEqual([
			{ kind: "semantic", text: "a2" },
		]);
		expect(session.storedResults.get(bPath)?.languageReports).toEqual([
			{ kind: "semantic", text: "b1" },
		]);
	});

	it.each(["add", "remove"])(
		"keeps reverse dependencies independent after a shared edge is %s",
		async (change) => {
			const { configDefinition, dependenciesByFilePath, host, root } =
				await createTestProject();
			const aPath = path.posix.join(root, "a.txt");
			const bPath = path.posix.join(root, "b.txt");
			const cPath = path.posix.join(root, "c.txt");
			const first = path.posix.join(root, "first.external");
			const second = path.posix.join(root, "second.external");
			dependenciesByFilePath.set(aPath, [first, second]);
			dependenciesByFilePath.set(bPath, [first, second]);
			using session = await HostLintSession.create(configDefinition, host);
			await session.lint({
				checkpoint: {
					changedFilePaths: new Set(),
					files: new Map([
						[aPath, { dependencies: [first, second], hash: "a" }],
						[bPath, { dependencies: [first, second], hash: "b" }],
						[cPath, { hash: "c" }],
					]),
					hashes: new Map(),
				},
			});
			const changed = change === "add" ? cPath : aPath;
			dependenciesByFilePath.set(changed, [change === "add" ? first : second]);
			await session.lintFiles([changed]);
			expect(lintedFileNames(await session.lintChangedFiles([first]))).toEqual(
				new Set(change === "add" ? ["a.txt", "b.txt", "c.txt"] : ["b.txt"]),
			);
			expect(lintedFileNames(await session.lintChangedFiles([second]))).toEqual(
				new Set(["a.txt", "b.txt"]),
			);
		},
	);

	it("accepts a one-shot iterator of changed files", async () => {
		const { configDefinition, host, root } = await createTestProject();
		using session = await HostLintSession.create(configDefinition, host);
		const aPath = path.posix.join(root, "a.txt");

		await session.lintFiles(session.allFilePaths);
		await writeFile(aPath, "a2");

		const results = await session.lintChangedFiles(new Set([aPath]).values());

		expect(lintedFileNames(results)).toEqual(new Set(["a.txt"]));
		expect(session.storedResults.get(aPath)?.languageReports).toEqual([
			{ kind: "semantic", text: "a2" },
		]);
	});

	it("orders file creation through the language", async () => {
		const orderedCreatedFilePaths: string[] = [];
		const orderFilePaths = vi.fn((filePaths: readonly string[]) =>
			filePaths.toReversed(),
		);
		const { configDefinition, host, root } = await createTestProject({
			orderedCreatedFilePaths,
			orderFilePaths,
		});
		using session = await HostLintSession.create(configDefinition, host);
		const aPath = path.posix.join(root, "a.txt");
		const bPath = path.posix.join(root, "b.txt");
		const cPath = path.posix.join(root, "c.txt");

		await session.lintFiles([aPath, bPath, cPath]);

		expect(orderFilePaths).toHaveBeenCalledWith(
			[aPath, bPath, cPath],
			expect.anything(),
		);
		expect(orderedCreatedFilePaths).toEqual([cPath, bPath, aPath]);
	});

	it("lints transitive dependents through multi-hop dependency chains", async () => {
		const { configDefinition, dependenciesByFilePath, host, root } =
			await createTestProject();
		const aPath = path.posix.join(root, "a.txt");
		const bPath = path.posix.join(root, "b.txt");
		const cPath = path.posix.join(root, "c.txt");
		dependenciesByFilePath.set(aPath, [bPath]);
		dependenciesByFilePath.set(bPath, [cPath]);
		using session = await HostLintSession.create(configDefinition, host);

		await session.lintFiles(session.allFilePaths);

		expect(lintedFileNames(await session.lintChangedFiles([cPath]))).toEqual(
			new Set(["a.txt", "b.txt", "c.txt"]),
		);
		expect(lintedFileNames(await session.lintChangedFiles([bPath]))).toEqual(
			new Set(["a.txt", "b.txt"]),
		);
		expect(lintedFileNames(await session.lintChangedFiles([aPath]))).toEqual(
			new Set(["a.txt"]),
		);
	});

	it("lints every file in a dependency cycle once", async () => {
		const { configDefinition, dependenciesByFilePath, host, root } =
			await createTestProject();
		const aPath = path.posix.join(root, "a.txt");
		const bPath = path.posix.join(root, "b.txt");
		const cPath = path.posix.join(root, "c.txt");
		dependenciesByFilePath.set(aPath, [bPath]);
		dependenciesByFilePath.set(bPath, [cPath]);
		dependenciesByFilePath.set(cPath, [aPath]);
		using session = await HostLintSession.create(configDefinition, host);

		await session.lintFiles(session.allFilePaths);

		expect(lintedFileNames(await session.lintChangedFiles([cPath]))).toEqual(
			new Set(["a.txt", "b.txt", "c.txt"]),
		);
	});

	it("lints exactly the requested files with lintFiles", async () => {
		const { configDefinition, dependenciesByFilePath, host, root } =
			await createTestProject();
		const aPath = path.posix.join(root, "a.txt");
		const bPath = path.posix.join(root, "b.txt");
		dependenciesByFilePath.set(aPath, [bPath]);
		using session = await HostLintSession.create(configDefinition, host);

		await session.lintFiles(session.allFilePaths);

		expect(lintedFileNames(await session.lintFiles([bPath]))).toEqual(
			new Set(["b.txt"]),
		);
	});

	it("lints changed files before their dependents", async () => {
		const { configDefinition, dependenciesByFilePath, host, root } =
			await createTestProject();
		const aPath = path.posix.join(root, "a.txt");
		const bPath = path.posix.join(root, "b.txt");
		const cPath = path.posix.join(root, "c.txt");
		dependenciesByFilePath.set(aPath, [bPath]);
		dependenciesByFilePath.set(bPath, [cPath]);
		using session = await HostLintSession.create(configDefinition, host);

		await session.lintFiles(session.allFilePaths);

		expect(
			Array.from((await session.lintChangedFiles([cPath])).keys(), (filePath) =>
				path.basename(filePath),
			),
		).toEqual(["c.txt", "a.txt", "b.txt"]);
	});

	it("reports changed file results before dependent results", async () => {
		const { configDefinition, dependenciesByFilePath, host, root } =
			await createTestProject();
		const aPath = path.posix.join(root, "a.txt");
		const bPath = path.posix.join(root, "b.txt");
		const cPath = path.posix.join(root, "c.txt");
		dependenciesByFilePath.set(aPath, [bPath]);
		dependenciesByFilePath.set(bPath, [cPath]);
		using session = await HostLintSession.create(configDefinition, host);
		const reportedPasses: Set<string>[] = [];

		await session.lintFiles(session.allFilePaths);
		await session.lintChangedFiles([cPath], {
			onResults(results) {
				reportedPasses.push(lintedFileNames(results));
			},
		});

		expect(reportedPasses).toEqual([
			new Set(["c.txt"]),
			new Set(["a.txt", "b.txt"]),
		]);
	});

	it.each([
		["the changed file", "c.txt", ["a.txt", "b.txt", "c.txt"]],
		["a dependent", "a.txt", ["a.txt", "b.txt"]],
	])(
		"relints files left unlinted when linting %s throws",
		async (_description, throwingFileName, expected) => {
			const throwingFileNames = new Set<string>();
			const { configDefinition, dependenciesByFilePath, host, root } =
				await createTestProject({ throwingFileNames });
			const aPath = path.posix.join(root, "a.txt");
			const bPath = path.posix.join(root, "b.txt");
			const cPath = path.posix.join(root, "c.txt");
			dependenciesByFilePath.set(aPath, [cPath]);
			dependenciesByFilePath.set(bPath, [cPath]);
			using session = await HostLintSession.create(configDefinition, host);

			await session.lintFiles(session.allFilePaths);
			throwingFileNames.add(throwingFileName);
			await expect(session.lintChangedFiles([cPath])).rejects.toThrow();
			throwingFileNames.clear();

			expect(lintedFileNames(await session.lintChangedFiles([bPath]))).toEqual(
				new Set(expected),
			);
		},
	);

	it("lints dependents of files outside the session", async () => {
		const { configDefinition, dependenciesByFilePath, host, root } =
			await createTestProject();
		const aPath = path.posix.join(root, "a.txt");
		const sharedPath = path.posix.join(root, "shared.json");
		dependenciesByFilePath.set(aPath, [sharedPath]);
		using session = await HostLintSession.create(configDefinition, host);

		await session.lintFiles(session.allFilePaths);

		expect(session.hasDependents(sharedPath)).toBe(true);
		expect(
			lintedFileNames(await session.lintChangedFiles([sharedPath])),
		).toEqual(new Set(["a.txt"]));
	});

	it("replaces dependencies when a file is relinted", async () => {
		const { configDefinition, dependenciesByFilePath, host, root } =
			await createTestProject();
		const aPath = path.posix.join(root, "a.txt");
		const bPath = path.posix.join(root, "b.txt");
		const cPath = path.posix.join(root, "c.txt");
		dependenciesByFilePath.set(aPath, [bPath]);
		using session = await HostLintSession.create(configDefinition, host);

		await session.lintFiles([aPath]);
		expect(session.hasDependents(bPath)).toBe(true);
		expect(session.hasDependents(cPath)).toBe(false);

		dependenciesByFilePath.set(aPath, [cPath]);
		await session.lintFiles([aPath]);

		expect(session.hasDependents(bPath)).toBe(false);
		expect(lintedFileNames(await session.lintChangedFiles([bPath]))).toEqual(
			new Set(["b.txt"]),
		);
		expect(lintedFileNames(await session.lintChangedFiles([cPath]))).toEqual(
			new Set(["a.txt", "c.txt"]),
		);
	});

	it("lints every file when a cache-invalidating file is relinted", async () => {
		const { configDefinition, host, root } = await createTestProject({
			invalidatingFileNames: new Set(["a.txt"]),
		});
		using session = await HostLintSession.create(configDefinition, host);
		const aPath = path.posix.join(root, "a.txt");
		const bPath = path.posix.join(root, "b.txt");

		await session.lintFiles(session.allFilePaths);

		expect(lintedFileNames(await session.lintChangedFiles([bPath]))).toEqual(
			new Set(["b.txt"]),
		);
		expect(lintedFileNames(await session.lintChangedFiles([aPath]))).toEqual(
			new Set(["a.txt", "b.txt", "c.txt"]),
		);
	});

	it("relints only previously linted files when a cache-invalidating file changes", async () => {
		const { configDefinition, host, root } = await createTestProject({
			invalidatingFileNames: new Set(["a.txt"]),
		});
		using session = await HostLintSession.create(configDefinition, host);
		const aPath = path.posix.join(root, "a.txt");
		const bPath = path.posix.join(root, "b.txt");

		await session.lintFiles([aPath, bPath]);

		expect(lintedFileNames(await session.lintChangedFiles([aPath]))).toEqual(
			new Set(["a.txt", "b.txt"]),
		);
	});

	it("lints every file when a relinted file starts invalidating the cache", async () => {
		const invalidatingFileNames = new Set<string>();
		const { configDefinition, host, root } = await createTestProject({
			invalidatingFileNames,
		});
		using session = await HostLintSession.create(configDefinition, host);
		const aPath = path.posix.join(root, "a.txt");
		const bPath = path.posix.join(root, "b.txt");

		await session.lintFiles(session.allFilePaths);
		invalidatingFileNames.add("a.txt");

		expect(lintedFileNames(await session.lintChangedFiles([aPath]))).toEqual(
			new Set(["a.txt", "b.txt", "c.txt"]),
		);

		invalidatingFileNames.clear();

		expect(lintedFileNames(await session.lintChangedFiles([aPath]))).toEqual(
			new Set(["a.txt", "b.txt", "c.txt"]),
		);
		expect(lintedFileNames(await session.lintChangedFiles([aPath]))).toEqual(
			new Set(["a.txt"]),
		);
		expect(lintedFileNames(await session.lintChangedFiles([bPath]))).toEqual(
			new Set(["b.txt"]),
		);
	});

	it("lints dependents of restored cached results", async () => {
		const { configDefinition, dependenciesByFilePath, host, root } =
			await createTestProject();
		const aPath = path.posix.join(root, "a.txt");
		const bPath = path.posix.join(root, "b.txt");
		dependenciesByFilePath.set(aPath, [bPath]);
		const cached = await lintIntoCachedResults(configDefinition, host);
		using session = await HostLintSession.create(configDefinition, host);

		await session.lint({
			checkpoint: {
				changedFilePaths: new Set(),
				files: cached,
				hashes: new Map(),
			},
		});

		expect(lintedFileNames(await session.lintChangedFiles([bPath]))).toEqual(
			new Set(["a.txt", "b.txt"]),
		);
	});

	it("lints every file when a restored cache-invalidating file stops invalidating", async () => {
		const invalidatingFileNames = new Set(["a.txt"]);
		const { configDefinition, host, root } = await createTestProject({
			invalidatingFileNames,
		});
		const cached = await lintIntoCachedResults(configDefinition, host);
		using session = await HostLintSession.create(configDefinition, host);

		await session.lint({
			checkpoint: {
				changedFilePaths: new Set(),
				files: cached,
				hashes: new Map(),
			},
		});
		invalidatingFileNames.clear();

		expect(
			lintedFileNames(
				await session.lintChangedFiles([path.posix.join(root, "a.txt")]),
			),
		).toEqual(new Set(["a.txt", "b.txt", "c.txt"]));
	});

	it("disposes language files and retained factories", async () => {
		const factoryDispose = vi.fn();
		const fileDispose = vi.fn();
		const { configDefinition, host, root } = await createTestProject({
			factoryDispose,
			fileDispose,
		});
		const session = await HostLintSession.create(configDefinition, host);

		await session.lintFiles([path.posix.join(root, "a.txt")]);
		session[Symbol.dispose]();

		expect(fileDispose).toHaveBeenCalledTimes(1);
		expect(factoryDispose).toHaveBeenCalledTimes(1);
	});

	it("ignores unknown files", async () => {
		const { configDefinition, host, root } = await createTestProject();
		using session = await HostLintSession.create(configDefinition, host);
		const unknownPath = path.posix.join(root, "unknown.txt");

		expect(session.hasFilePath(path.posix.join(root, "a.txt"))).toBe(true);
		expect(session.hasFilePath(unknownPath)).toBe(false);
		expect(await session.lintFiles([unknownPath])).toEqual(new Map());
	});
});

async function createTestProject({
	factoryDispose,
	fileDispose,
	invalidatingFileNames,
	orderedCreatedFilePaths,
	orderFilePaths,
	throwingFileNames,
}: {
	factoryDispose?: () => void;
	fileDispose?: () => void;
	invalidatingFileNames?: Set<string>;
	orderedCreatedFilePaths?: string[];
	orderFilePaths?: (filePaths: readonly string[]) => string[];
	throwingFileNames?: Set<string>;
} = {}) {
	const root = normalizePath(
		await mkdtemp(path.join(os.tmpdir(), "flint-lint-session-")),
	);
	tempDirectories.push(root);

	await writeFile(path.posix.join(root, "a.txt"), "a1");
	await writeFile(path.posix.join(root, "b.txt"), "b1");
	await writeFile(path.posix.join(root, "c.txt"), "c1");

	const host = createDiskBackedLinterHost(root);
	const dependenciesByFilePath = new Map<string, string[]>();
	const createFileFactory = vi.fn(() => ({
		...(factoryDispose && { [Symbol.dispose]: factoryDispose }),
		createFile(data: FileAboutData) {
			orderedCreatedFilePaths?.push(data.filePath);
			if (throwingFileNames?.has(path.basename(data.filePath))) {
				throw new Error(`Failed to create ${data.filePath}.`);
			}
			return {
				...(fileDispose && { [Symbol.dispose]: fileDispose }),
				about: data,
				getFileCacheImpacts: () => ({
					dependencies: dependenciesByFilePath.get(data.filePath) ?? [],
					isGlobalDependency:
						invalidatingFileNames?.has(path.basename(data.filePath)) ?? false,
				}),
				getLanguageReports: () => [
					{ kind: "semantic" as const, text: data.sourceText },
				],
				runFileVisitors: ({ enter }: GroupedFileVisitors<TestNodes>) => {
					for (const subscription of getFileVisitorSubscriptions(
						enter,
						"Root",
					) ?? []) {
						subscription({ filePath: data.filePath });
					}
				},
				services: {
					sourceText: data.sourceText,
				},
			};
		},
	}));

	const language = createLanguage<TestNodes, TestServices>({
		about: { name: "Test" },
		createFileFactory,
		...(orderFilePaths && { orderFilePaths }),
	});

	const ruleCreator = new RuleCreator({
		docs: (ruleId) => `https://example.com/rules/${ruleId}`,
		pluginId: "test",
		presets: [],
	});

	const rule = ruleCreator.createRule(language, {
		about: {
			description: "Test rule.",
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
					Root(_node, services) {
						if (typeof services.sourceText !== "string") {
							throw new TypeError("Expected source text.");
						}

						context.report({
							message: "found",
							range: { begin: 0, end: 0 },
						});
					},
				},
			};
		},
	});

	const configDefinition: ProcessedConfigDefinition = {
		filePath: path.posix.join(root, "flint.config.js"),
		use: [
			{
				files: ["*.txt"],
				rules: [rule],
			},
		],
	};

	return {
		configDefinition,
		createFileFactory,
		dependenciesByFilePath,
		host,
		root,
	};
}

function lintedFileNames(results: Map<string, unknown>) {
	return new Set(
		Array.from(results.keys(), (filePath) => path.basename(filePath)),
	);
}

async function lintIntoCachedResults(
	configDefinition: ProcessedConfigDefinition,
	host: LinterHost,
) {
	using session = await HostLintSession.create(configDefinition, host);

	await session.lintFiles(session.allFilePaths);

	return new Map(
		Array.from(
			session.storedResults,
			([filePath, { dependencies, hash, isGlobalDependency }]) => [
				filePath,
				{
					dependencies: Array.from(dependencies),
					hash,
					...(isGlobalDependency && { isGlobalDependency }),
				},
			],
		),
	);
}
