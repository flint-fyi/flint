import { afterEach, describe, expect, it, vi } from "vitest";

import { createVFSLinterHost } from "../host/createVFSLinterHost.ts";
import { createLanguage } from "../languages/createLanguage.ts";
import { getFileVisitorSubscriptions } from "../languages/groupFileVisitors.ts";
import { RuleCreator } from "../rules/RuleCreator.ts";
import { runConfig } from "./runConfig.ts";

const ruleCreator = new RuleCreator({
	docs: (ruleId) => `https://example.com/${ruleId}`,
	pluginId: "test",
	presets: [],
});

describe(runConfig, () => {
	afterEach(() => {
		vi.restoreAllMocks();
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

		const results = await runConfig(config, host, { ignoreCache: true });

		expect(results.ruleCount).toBe(1);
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
		await runConfig(config, host, options);
		const writeFile = vi.spyOn(host, "writeFile");

		await runConfig(config, host, options);
		expect(writeFile).not.toHaveBeenCalled();

		host.vfsDeleteFile("/root/b.ts");
		await runConfig(config, host, options);
		expect(writeFile).toHaveBeenCalledOnce();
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
				filePath: "/root/flint.config.ts",
				use: [{ files: ["a.ts"], rules: [rule] }],
			};
			const options = { cacheLocation: "/root/cache.json" };
			host.vfsUpsertFile(config.filePath, "");
			host.vfsUpsertFile("package.json", "{}");
			host.vfsUpsertFile("/root/a.ts", "a");
			host.vfsUpsertFile(dependencyPath, "{}");

			await runConfig(config, host, options);
			await runConfig(config, host, options);
			await runConfig(config, host, options);

			expect(visited).toEqual(["/root/a.ts", "/root/a.ts"]);
		},
	);

	it.each(["changed", "deleted"])(
		"re-lints unrelated files when a global declaration is %s after a cache hit",
		async (change) => {
			const clock = vi.spyOn(Date, "now").mockReturnValue(1000);
			const host = createVFSLinterHost({ caseSensitive: true, cwd: "/root" });
			const globalPath = "/root/global.d.ts";
			const unrelatedPath = "/root/unrelated.ts";
			const visited: string[] = [];
			const language = createLanguage<{ text: string }>({
				about: { name: "test" },
				createFileFactory: () => ({
					createFile: (about) => ({
						about,
						getFileCacheImpacts: () => ({
							dependencies: [],
							isGlobalDependency: about.filePath === globalPath,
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
			// Cache config validation currently looks up this relative path.
			host.vfsUpsertFile("package.json", "{}");
			host.vfsUpsertFile(globalPath, "declare const value: string;");
			host.vfsUpsertFile(unrelatedPath, "value;");

			const initial = await runConfig(config, host, options);
			expect(visited).toContain(unrelatedPath);
			expect(initial.allFileResults.get(unrelatedPath)?.dependencies).toEqual(
				new Set(),
			);
			expect(
				initial.allFileResults.get(unrelatedPath)?.reports[0]?.data,
			).toEqual({
				declaration: "declare const value: string;",
			});
			visited.length = 0;
			clock.mockReturnValue(2000);

			const unchanged = await runConfig(config, host, options);
			expect(visited).toEqual([]);
			expect(unchanged.cached?.has(globalPath)).toBe(true);
			expect(unchanged.cached?.has(unrelatedPath)).toBe(true);
			expect(
				unchanged.allFileResults.get(unrelatedPath)?.reports[0]?.data,
			).toEqual({ declaration: "declare const value: string;" });
			clock.mockReturnValue(3000);
			if (change === "changed") {
				host.vfsUpsertFile(globalPath, "declare const value: number;");
			} else {
				host.vfsDeleteFile(globalPath);
			}

			const changed = await runConfig(config, host, options);
			expect(visited).toContain(unrelatedPath);
			expect(
				changed.allFileResults.get(unrelatedPath)?.reports[0]?.data,
			).toEqual({
				declaration:
					change === "changed" ? "declare const value: number;" : "missing",
			});
		},
	);
});
