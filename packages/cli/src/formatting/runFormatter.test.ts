import { mkdir, mkdtemp, rm, symlink, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import path from "node:path";

import type * as formatly from "formatly";
import { resolveFormatter, type Formatter } from "formatly";
import {
	beforeEach,
	describe,
	expect,
	it,
	onTestFinished,
	vi,
	type Mock,
} from "vitest";

import {
	createVFSLinterHost,
	type FormatterCacheStorage,
	type LintResultsMaybeWithChanges,
	type VFSLinterHost,
} from "@flint.fyi/core";
import { nullThrows } from "@flint.fyi/utils";

import { runFormatter } from "./runFormatter.ts";

vi.mock("formatly", () => ({ resolveFormatter: vi.fn() }));

describe(runFormatter, () => {
	beforeEach(() => {
		vi.mocked(resolveFormatter).mockReset();
	});

	it("skips formatting when no formatter is detected", async () => {
		const host = createVFSLinterHost({ caseSensitive: true, cwd: "/root" });
		host.vfsUpsertFile("/root/index.ts", "const value=1;");

		expect(
			await runFormatter(host, createLintResults("/root/index.ts"), false),
		).toBeUndefined();
		expect(await host.readFile("/root/index.ts")).toBe("const value=1;");
	});

	it.each([false, true, undefined])(
		"checks files with the detected formatter and writes only when fix is %s",
		async (fix) => {
			const host = createVFSLinterHost({ caseSensitive: true, cwd: "/root" });
			host.vfsUpsertFile("/root/dirty.ts", "const value=1;");
			host.vfsUpsertFile("/root/clean.ts", "const value = 1;\n");
			host.vfsUpsertFile("/root/changed.ts", "const value=1;");
			const formatText = vi.fn<Formatter["formatText"]>().mockResolvedValue({
				formatted: "const value = 1;\n",
			});
			vi.mocked(resolveFormatter).mockResolvedValue({
				checker: vi.fn(),
				formatText,
				name: "biome",
				runner: vi.fn(),
				testers: {
					configFile: /biome/,
					formatScript: /biome/,
					script: /biome/,
				},
			});

			expect(
				(
					await runFormatter(
						host,
						{
							...createLintResults(
								"/root/dirty.ts",
								"/root/clean.ts",
								"/root/missing.ts",
							),
							changed: new Set(["/root/changed.ts", "/root/dirty.ts"]),
						},
						fix,
					)
				)?.results,
			).toEqual({
				clean: new Set(["/root/clean.ts"]),
				dirty: new Set(["/root/changed.ts", "/root/dirty.ts"]),
				failed: new Map(),
				written: !!fix,
			});
			expect(formatText).toHaveBeenCalledTimes(3);
			expect(formatText).toHaveBeenCalledWith({
				cwd: "/root",
				filePath: "/root/dirty.ts",
				text: "const value=1;",
			});
			expect(await host.readFile("/root/dirty.ts")).toBe(
				fix ? "const value = 1;\n" : "const value=1;",
			);
			expect(await host.readFile("/root/changed.ts")).toBe(
				fix ? "const value = 1;\n" : "const value=1;",
			);
		},
	);

	it("records formatter errors without writing the file and still formats other files", async () => {
		const host = createVFSLinterHost({ caseSensitive: true, cwd: "/root" });
		host.vfsUpsertFile("/root/broken.ts", "const invalid =");
		host.vfsUpsertFile("/root/dirty.ts", "const value=1;");
		vi.mocked(resolveFormatter).mockResolvedValue({
			checker: vi.fn(),
			formatText: vi.fn<Formatter["formatText"]>(({ text }) =>
				Promise.resolve(
					text === "const invalid ="
						? {
								error: new Error(
									"Missing catch or finally clause (1:61)\n> 1 | const invalid =",
								),
							}
						: { formatted: "const value = 1;\n" },
				),
			),
			name: "biome",
			runner: vi.fn(),
			testers: { configFile: /biome/, formatScript: /biome/, script: /biome/ },
		});

		expect(
			(
				await runFormatter(
					host,
					createLintResults("/root/broken.ts", "/root/dirty.ts"),
					true,
				)
			)?.results,
		).toEqual({
			clean: new Set(),
			dirty: new Set(["/root/dirty.ts"]),
			failed: new Map([
				["/root/broken.ts", "Missing catch or finally clause (1:61)"],
			]),
			written: true,
		});
		expect(await host.readFile("/root/broken.ts")).toBe("const invalid =");
		expect(await host.readFile("/root/dirty.ts")).toBe("const value = 1;\n");
	});

	it.each(["/root", undefined])(
		"detects once using repository root %s or the working directory",
		async (repositoryRoot) => {
			const host = createVFSLinterHost({
				caseSensitive: true,
				cwd: "/root/packages/project",
			});
			vi.spyOn(host, "getRepositoryRoot").mockReturnValue(repositoryRoot);

			await runFormatter(host, createLintResults(), false);

			expect(resolveFormatter).toHaveBeenCalledExactlyOnceWith(
				repositoryRoot ?? "/root/packages/project",
			);
		},
	);

	it("skips cached files when the formatter and its config files are unchanged since it last needed no changes to them", async () => {
		const host = createCachingHost();
		const formatText = mockFormatter();
		const lintResults = {
			...createLintResults("/root/clean.ts", "/root/dirty.ts"),
			cached: new Map([
				["/root/clean.ts", { formatted: true as const, timestamp: 0 }],
				["/root/dirty.ts", { timestamp: 0 }],
			]),
			cachedFormatter: await createFormatterCache(host),
		};

		const formatterRun = await runFormatter(host, lintResults, false);

		expect(formatterRun).toEqual({
			cache: {
				formatted: new Set(["/root/clean.ts"]),
				formatter: await createFormatterCache(host),
			},
			results: {
				clean: new Set(["/root/clean.ts"]),
				dirty: new Set(["/root/dirty.ts"]),
				failed: new Map(),
				written: false,
			},
		});
		expect(formatText).toHaveBeenCalledExactlyOnceWith({
			cwd: "/root",
			filePath: "/root/dirty.ts",
			text: "const value=1;",
		});
	});

	it.each<[string, (current: FormatterCacheStorage) => FormatterCacheStorage]>([
		[
			"the formatter's name changed",
			(current) => ({ ...current, name: "prettier" }),
		],
		["a config file was added", (current) => ({ ...current, configs: {} })],
		[
			"a config file was touched",
			(current) => ({ ...current, configs: { "/root/biome.json": -1 } }),
		],
		[
			"a config file was removed",
			(current) => ({
				...current,
				configs: { ...current.configs, "/root/.editorconfig": 0 },
			}),
		],
	])("formats cached files when %s", async (_, createCachedFormatter) => {
		const host = createCachingHost();
		const formatText = mockFormatter();

		await runFormatter(
			host,
			{
				...createLintResults("/root/clean.ts"),
				cached: new Map([
					["/root/clean.ts", { formatted: true as const, timestamp: 0 }],
				]),
				cachedFormatter: createCachedFormatter(
					await createFormatterCache(host),
				),
			},
			false,
		);

		expect(formatText).toHaveBeenCalledOnce();
	});

	it("formats changed files when they were cached as formatted", async () => {
		const host = createCachingHost();
		const formatText = mockFormatter();

		await runFormatter(
			host,
			{
				...createLintResults("/root/clean.ts"),
				cached: new Map([
					["/root/clean.ts", { formatted: true as const, timestamp: 0 }],
				]),
				cachedFormatter: await createFormatterCache(host),
				changed: new Set(["/root/clean.ts"]),
			},
			true,
		);

		expect(formatText).toHaveBeenCalledOnce();
	});

	it("formats and returns no cache when given file paths", async () => {
		const host = createCachingHost();
		const formatText = mockFormatter();

		const formatterRun = await runFormatter(
			host,
			{
				...createLintResults("/root/clean.ts"),
				cached: new Map([
					["/root/clean.ts", { formatted: true as const, timestamp: 0 }],
				]),
				cachedFormatter: await createFormatterCache(host),
			},
			false,
			["/root/clean.ts"],
		);

		expect(formatterRun?.cache).toBeUndefined();
		expect(formatText).toHaveBeenCalledOnce();
	});

	it("records unsupported files as formatted and dirty files as not formatted when fixing", async () => {
		const host = createCachingHost();
		host.vfsUpsertFile("/root/image.svg", "<svg />");
		mockFormatter((filePath) => filePath.endsWith(".svg"));

		const formatterRun = await runFormatter(
			host,
			createLintResults("/root/clean.ts", "/root/dirty.ts", "/root/image.svg"),
			true,
		);

		expect(formatterRun?.cache?.formatted).toEqual(
			new Set(["/root/clean.ts", "/root/image.svg"]),
		);
	});

	it("uses real formatter configuration and ignore files from the repository root and skips unsupported files", async () => {
		const root = await mkdtemp(path.join(tmpdir(), "flint-formatly-"));
		onTestFinished(async () => {
			await rm(root, { force: true, recursive: true });
		});
		const require = createRequire(import.meta.url);
		await mkdir(path.join(root, "node_modules"));
		await symlink(
			path.dirname(require.resolve("prettier/package.json")),
			path.join(root, "node_modules/prettier"),
			"junction",
		);
		await writeFile(path.join(root, ".prettierrc.json"), '{"semi":false}');
		await writeFile(path.join(root, ".prettierignore"), "ignored.ts\n");
		await writeFile(path.join(root, ".gitignore"), "generated.ts\n");
		vi.mocked(resolveFormatter).mockImplementation(
			(await vi.importActual<typeof formatly>("formatly")).resolveFormatter,
		);
		const host = createVFSLinterHost({
			caseSensitive: true,
			cwd: path.join(root, "nested"),
		});
		vi.spyOn(host, "getRepositoryRoot").mockReturnValue(root);
		const included = path.join(root, "included.ts");
		const ignored = path.join(root, "ignored.ts");
		const generated = path.join(root, "generated.ts");
		host.vfsUpsertFile(included, "const value=1;");
		host.vfsUpsertFile(ignored, "const invalid =");
		host.vfsUpsertFile(generated, "const invalid =");
		const svelte = path.join(root, "Component.svelte");
		host.vfsUpsertFile(svelte, "<p>{value}</p>");

		expect(
			(
				await runFormatter(
					host,
					createLintResults(included, ignored, generated, svelte),
					true,
				)
			)?.results,
		).toEqual({
			clean: new Set([generated, ignored]),
			dirty: new Set([included]),
			failed: new Map(),
			written: true,
		});
		expect(await host.readFile(included)).toBe("const value = 1\n");
		expect(await host.readFile(svelte)).toBe("<p>{value}</p>");
		expect(await host.readFile(ignored)).toBe("const invalid =");
		expect(await host.readFile(generated)).toBe("const invalid =");
	});
});

function createCachingHost(): VFSLinterHost {
	const host = createVFSLinterHost({ caseSensitive: true, cwd: "/root" });
	host.vfsUpsertFile("/root/biome.json", "{}");
	host.vfsUpsertFile("/root/clean.ts", "const value = 1;\n");
	host.vfsUpsertFile("/root/dirty.ts", "const value=1;");
	return host;
}

async function createFormatterCache(
	host: VFSLinterHost,
): Promise<FormatterCacheStorage> {
	return {
		configs: {
			"/root/biome.json": nullThrows(
				await host.getFileTouchTime("/root/biome.json"),
				"Touch time exists",
			),
		},
		name: "biome",
	};
}

function createLintResults(
	...allFilePaths: string[]
): LintResultsMaybeWithChanges {
	return {
		allFilePaths: new Set(allFilePaths),
		allFileResults: new Map(),
		cached: undefined,
		ruleCount: 0,
	};
}

function mockFormatter(
	isUnsupported: (filePath: string) => boolean = () => false,
): Mock<Formatter["formatText"]> {
	const formatText = vi.fn<Formatter["formatText"]>(({ filePath }) =>
		Promise.resolve(
			isUnsupported(filePath)
				? { unsupported: true }
				: { formatted: "const value = 1;\n" },
		),
	);
	vi.mocked(resolveFormatter).mockResolvedValue({
		checker: vi.fn(),
		formatText,
		name: "biome",
		runner: vi.fn(),
		testers: {
			configFile: /^biome\.json$/,
			formatScript: /biome/,
			script: /biome/,
		},
	});
	return formatText;
}
