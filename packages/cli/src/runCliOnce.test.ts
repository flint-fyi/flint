import { describe, expect, it, vi } from "vitest";

import {
	createLanguage,
	createVFSLinterHost,
	RuleCreator,
	type ProcessedConfigDefinition,
} from "@flint.fyi/core";

import { loadConfigDefinition } from "./loadConfigDefinition.ts";
import type { Renderer } from "./renderers/types.ts";
import { runCliOnce } from "./runCliOnce.ts";

vi.mock("./loadConfigDefinition.ts", () => ({
	loadConfigDefinition: vi.fn(),
}));

describe(runCliOnce, () => {
	it.each([false, true])(
		"disposes language file factories before rendering with fix: %s",
		async (fix) => {
			const events: string[] = [];
			const host = createVFSLinterHost({ caseSensitive: true, cwd: "/root" });
			host.vfsUpsertFile("/root/a.txt", "a1");
			host.vfsUpsertFile("flint.config.ts", "");
			host.vfsUpsertFile("package.json", "{}");
			const language = createLanguage<object>({
				about: { name: "Test" },
				createFileFactory: () => ({
					createFile(about) {
						events.push("create");
						return {
							about,
							runFileVisitors() {
								/* The rule has no visitors. */
							},
							services: {},
						};
					},
					[Symbol.dispose]() {
						events.push("dispose");
					},
				}),
			});
			const configDefinition: ProcessedConfigDefinition = {
				filePath: "flint.config.ts",
				use: [
					{
						files: ["*.txt"],
						rules: [
							new RuleCreator({
								docs: (ruleId) => `https://example.com/${ruleId}`,
								pluginId: "test",
								presets: [],
							}).createRule(language, {
								about: { description: "Test.", id: "test" },
								messages: {},
								setup: () => ({}),
							}),
						],
					},
				],
			};
			vi.mocked(loadConfigDefinition).mockResolvedValue(configDefinition);

			await runCliOnce(
				host,
				"flint.config.ts",
				{
					announce: vi.fn(),
					render() {
						events.push("render");
					},
				} satisfies Renderer,
				{ fix, "skip-formatting": true },
			);

			expect(events).toEqual(["create", "dispose", "render"]);
		},
	);
});
