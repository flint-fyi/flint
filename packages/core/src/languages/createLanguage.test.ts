import { describe, expect, it, vi } from "vitest";

import { createVFSLinterHost } from "../host/createVFSLinterHost.ts";
import { RuleCreator } from "../rules/RuleCreator.ts";
import { createLanguage } from "./createLanguage.ts";
import { getFileVisitorSubscriptions } from "./groupFileVisitors.ts";

describe(createLanguage, () => {
	it("does not run a file's visitors when no rule has visitors", async () => {
		const host = createVFSLinterHost({ caseSensitive: true, cwd: "/" });
		const runFileVisitors = vi.fn();
		const language = createLanguage<{ node: object }>({
			about: { name: "Test" },
			createFileFactory: () => ({
				createFile: (about) => ({ about, runFileVisitors, services: {} }),
			}),
		});
		using file = language.createFileFactory(host).createFile({
			filePath: "file.txt",
			filePathAbsolute: "/file.txt",
			sourceText: "",
		});

		const rule = new RuleCreator({
			docs: () => "https://example.com",
			pluginId: "test",
			presets: [],
		}).createRule(language, {
			about: { description: "", id: "test" },
			messages: {},
			setup: () => ({ visitors: {} }),
		});
		const runtime = await rule.setup({ host, report: vi.fn() });

		runtime?.addFileVisitors?.(file, {});
		file.runFileVisitors();

		expect(runFileVisitors).not.toHaveBeenCalled();
	});

	it("replaces services for visitors only during the callback when a language runs them with overrides", async () => {
		const host = createVFSLinterHost({ caseSensitive: true, cwd: "/" });
		const seen: string[] = [];
		const language = createLanguage<
			{ node: object },
			{ kept: string; replaced: string }
		>({
			about: { name: "Test" },
			createFileFactory: () => ({
				createFile: (about) => ({
					about,
					runFileVisitors(visitors, withServices) {
						const visit = (): void => {
							for (const subscription of getFileVisitorSubscriptions(
								visitors.enter,
								"node",
							) ?? []) {
								subscription({});
							}
						};
						visit();
						withServices({ replaced: "override" }, visit);
						visit();
					},
					services: { kept: "kept", replaced: "original" },
				}),
			}),
		});
		using file = language.createFileFactory(host).createFile({
			filePath: "file.txt",
			filePathAbsolute: "/file.txt",
			sourceText: "",
		});

		const rule = new RuleCreator({
			docs: () => "https://example.com",
			pluginId: "test",
			presets: [],
		}).createRule(language, {
			about: { description: "", id: "test" },
			messages: {},
			setup: () => ({
				visitors: {
					node: (_node, { kept, replaced }) => {
						seen.push(`${kept} ${replaced}`);
					},
				},
			}),
		});
		const runtime = await rule.setup({ host, report: vi.fn() });

		runtime?.addFileVisitors?.(file, {});
		file.runFileVisitors();

		expect(seen).toEqual(["kept original", "kept override", "kept original"]);
	});

	it("throws when a rule is given a file from another language", async () => {
		const host = createVFSLinterHost({ caseSensitive: true, cwd: "/" });
		const runFileVisitors = vi.fn();
		const createLanguageNamed = (name: string) =>
			createLanguage<{ node: object }>({
				about: { name },
				createFileFactory: () => ({
					createFile: (about) => ({ about, runFileVisitors, services: {} }),
				}),
			});
		using file = createLanguageNamed("Second")
			.createFileFactory(host)
			.createFile({
				filePath: "file.txt",
				filePathAbsolute: "/file.txt",
				sourceText: "",
			});

		const rule = new RuleCreator({
			docs: () => "https://example.com",
			pluginId: "test",
			presets: [],
		}).createRule(createLanguageNamed("First"), {
			about: { description: "", id: "test" },
			messages: {},
			setup: () => ({ visitors: { node: vi.fn() } }),
		});
		const runtime = await rule.setup({ host, report: vi.fn() });

		expect(() => runtime?.addFileVisitors?.(file, {})).toThrow(
			'Rule "test" was given a file not created by the First language.',
		);
		file.runFileVisitors();
		expect(runFileVisitors).not.toHaveBeenCalled();
	});
});
