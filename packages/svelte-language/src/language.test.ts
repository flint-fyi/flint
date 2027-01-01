import "./language.ts";

import { describe, expect, it, vi } from "vitest";

import { createVFSLinterHost, type LinterHost } from "@flint.fyi/core";
import { typescriptLanguage } from "@flint.fyi/typescript-language";

const filePathAbsolute = "/root/a.svelte";

function collectDirectives(sourceText: string) {
	const vfs = createVFSLinterHost({ caseSensitive: true, cwd: "/root" });
	vfs.vfsUpsertFile(
		"/root/tsconfig.json",
		JSON.stringify({ files: ["a.svelte"] }),
	);
	vfs.vfsUpsertFile(filePathAbsolute, sourceText);
	const host: LinterHost = {
		...vfs,
		watchDirectorySync: () => ({ [Symbol.dispose]: vi.fn() }),
		watchFileSync: () => ({ [Symbol.dispose]: vi.fn() }),
	};
	using file = typescriptLanguage.createFileFactory(host).createFile({
		filePath: filePathAbsolute,
		filePathAbsolute,
		sourceText,
	});

	return { directives: file.directives, reports: file.reports };
}

describe("svelteLanguage", () => {
	it.each([
		["starts the file", "<!-- flint-disable-file a/b -->\n<p>Text</p>\n"],
		[
			"follows a comment",
			"<!-- note -->\n<!-- flint-disable-file a/b -->\n<p>Text</p>\n",
		],
		[
			"follows a comment and precedes a script",
			"<!-- note -->\n<!-- flint-disable-file a/b -->\n<script>\n\tlet a = 1;\n</script>\n",
		],
		[
			"follows only comments in the file",
			"<!-- note -->\n<!-- flint-disable-file a/b -->\n",
		],
	])("does not report a file directive that %s", (_, sourceText) => {
		expect(collectDirectives(sourceText)).toMatchObject({
			directives: [{ selections: ["a/b"], type: "disable-file" }],
			reports: [],
		});
	});

	it.each([
		[
			"an element",
			"<!-- note -->\n<p>Text</p>\n<!-- flint-disable-file a/b -->\n",
		],
		[
			"a script",
			"<!-- note -->\n<script></script>\n<!-- flint-disable-file a/b -->\n",
		],
		[
			"a style",
			"<!-- note -->\n<style></style>\n<!-- flint-disable-file a/b -->\n",
		],
		["text", "<!-- note -->\ntext\n<!-- flint-disable-file a/b -->\n"],
	])("reports a file directive that follows %s", (_, sourceText) => {
		expect(collectDirectives(sourceText)).toMatchObject({
			directives: [{ selections: ["a/b"], type: "disable-file" }],
			reports: [{ about: { id: "commentDirectiveFileAfterContent" } }],
		});
	});

	it("reports a directive without a selection", () => {
		expect(
			collectDirectives("<!-- flint-disable-file -->\n<p>Text</p>\n"),
		).toMatchObject({
			directives: [],
			reports: [{ about: { id: "commentDirectiveNoSelection" } }],
		});
	});

	it("keeps a file in its project when a TypeScript file has the same name", () => {
		const layoutPath = "/root/src/+layout.svelte";
		const sourceText = `<script lang="ts">
	import { page } from "$app/state";
	const value: number = page;
</script>
`;
		const vfs = createVFSLinterHost({ caseSensitive: true, cwd: "/root" });
		vfs.vfsUpsertFile(
			"/root/tsconfig.json",
			JSON.stringify({ include: ["src"] }),
		);
		vfs.vfsUpsertFile(
			"/root/src/ambient.d.ts",
			`declare module "$app/state" { export const page: string; }`,
		);
		vfs.vfsUpsertFile("/root/src/+layout.ts", "export const ssr = false;");
		vfs.vfsUpsertFile(layoutPath, sourceText);
		const host: LinterHost = {
			...vfs,
			watchDirectorySync: () => ({ [Symbol.dispose]: vi.fn() }),
			watchFileSync: () => ({ [Symbol.dispose]: vi.fn() }),
		};
		using file = typescriptLanguage.createFileFactory(host).createFile({
			filePath: layoutPath,
			filePathAbsolute: layoutPath,
			sourceText,
		});

		expect(file.getLanguageReports?.(host)).toContainEqual(
			expect.objectContaining({
				text: "Type 'string' is not assignable to type 'number'.",
			}),
		);
	});
});
