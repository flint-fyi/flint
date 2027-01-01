import { setFlagsFromString } from "node:v8";
import { runInNewContext } from "node:vm";

import type { Program } from "typescript";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
	createVFSLinterHost,
	HostLintSession,
	RuleCreator,
	type LinterHost,
} from "@flint.fyi/core";

import { svelteLanguage } from "./language.ts";

setFlagsFromString("--expose-gc");
const collectGarbage = runInNewContext("gc") as () => void;

describe(HostLintSession, () => {
	afterEach(() => {
		vi.useRealTimers();
	});

	it("releases a project's program once another project is linted", async () => {
		vi.useFakeTimers({ toFake: ["performance"] });
		const vfs = createVFSLinterHost({ caseSensitive: true, cwd: "/root" });
		for (const directory of ["/root/a", "/root/b"]) {
			vfs.vfsUpsertFile(
				`${directory}/tsconfig.json`,
				JSON.stringify({ files: ["index.svelte"] }),
			);
			vfs.vfsUpsertFile(
				`${directory}/index.svelte`,
				'<script lang="ts">\n\tlet value = 1;\n</script>\n',
			);
		}
		const host: LinterHost = {
			...vfs,
			watchDirectorySync: () => ({ [Symbol.dispose]: vi.fn() }),
			watchFileSync: () => ({ [Symbol.dispose]: vi.fn() }),
		};
		const programs = new Map<string, WeakRef<Program>>();
		let programsInTeardown: string[] | undefined;
		const rule = new RuleCreator({
			docs: (ruleId) => `https://example.com/${ruleId}`,
			pluginId: "test",
			presets: [],
		}).createRule(svelteLanguage, {
			about: { description: "", id: "programs" },
			messages: {
				message: { primary: "Message.", secondary: [], suggestions: [] },
			},
			setup(context) {
				return {
					async teardown() {
						// WeakRefs keep their targets alive until the current job ends.
						await new Promise((resolve) => setImmediate(resolve));
						collectGarbage();
						programsInTeardown = [...programs]
							.filter(([, program]) => program.deref())
							.map(([filePath]) => filePath);

						context.report({
							filePath: "/root/a/index.svelte",
							message: "message",
							// Negative begins are source ranges, as from reportSourceCode.
							range: { begin: -20, end: 23 },
						});
					},
					visitors: {
						SourceFile(node, { program }) {
							programs.set(node.fileName, new WeakRef(program));
							// typescript-eslint cleans up closed projects at most every 250 ms.
							vi.advanceTimersByTime(250);
						},
					},
				};
			},
		});
		using session = await HostLintSession.create(
			{
				filePath: "/root/flint.config.ts",
				use: [{ files: ["**/*.svelte"], rules: [rule] }],
			},
			host,
		);

		const { allFileResults } = await session.lint();

		expect([...programs.keys()]).toEqual([
			"/root/a/index.svelte",
			"/root/b/index.svelte",
		]);
		expect(programsInTeardown).toEqual(["/root/b/index.svelte"]);
		expect(
			[...allFileResults].map(([filePath, { reports }]) => [
				filePath,
				reports.map(({ range }) => range.begin.raw),
			]),
		).toEqual([
			["/root/a/index.svelte", [20]],
			["/root/b/index.svelte", []],
		]);
	});
});
