import "./language.ts";

import { describe, expect, it, vi } from "vitest";

import { createVFSLinterHost, type LinterHost } from "@flint.fyi/core";
import { createDiskBackedLinterHost } from "@flint.fyi/core/node";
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

function createTypeErrorCollector(
	compilerOptions: Record<string, unknown> = {},
	files: Record<string, string> = {},
) {
	// Svelte's types are resolved from this package's node_modules.
	const cwd = `${import.meta.dirname}/fixture`;
	const vfs = createVFSLinterHost({
		baseHost: createDiskBackedLinterHost(cwd),
	});
	vfs.vfsUpsertFile(
		`${cwd}/tsconfig.json`,
		JSON.stringify({
			compilerOptions: {
				lib: ["dom", "esnext"],
				module: "preserve",
				strict: true,
				target: "esnext",
				types: [],
				...compilerOptions,
			},
			include: ["**/*.svelte", "**/*.ts"],
		}),
	);
	for (const [filePath, sourceText] of Object.entries(files)) {
		vfs.vfsUpsertFile(`${cwd}/${filePath}`, sourceText);
	}
	const host: LinterHost = {
		...vfs,
		watchDirectorySync: () => ({ [Symbol.dispose]: vi.fn() }),
		watchFileSync: () => ({ [Symbol.dispose]: vi.fn() }),
	};
	const factory = typescriptLanguage.createFileFactory(host);

	return (filePath: string, sourceText: string) => {
		vfs.vfsUpsertFile(`${cwd}/${filePath}`, sourceText);
		using file = factory.createFile({
			filePath,
			filePathAbsolute: `${cwd}/${filePath}`,
			sourceText,
		});

		return file.getLanguageReports?.(host).map(({ text }) => text);
	};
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

	it.each([
		["a plain script", "<script>"],
		["a TypeScript script", '<script lang="ts">'],
	])("types SvelteKit's data prop in %s", (_, scriptTag) => {
		const collectTypeErrors = createTypeErrorCollector(
			{ allowJs: true, checkJs: true },
			{
				"src/routes/$types.d.ts":
					"export interface PageData { title: string }\n",
			},
		);

		expect(
			collectTypeErrors(
				"src/routes/+page.svelte",
				`${scriptTag}\n\tlet { data } = $props();\n</script>\n{data.title}{data.missing}\n`,
			),
		).toEqual(["Property 'missing' does not exist on type 'PageData'."]);
	});

	const reassignment = "\n\tlet value = 1;\n\tvalue = 'a';\n</script>\n";
	const reassignmentError = "Type 'string' is not assignable to type 'number'.";

	it.each([
		["checks", { allowJs: true, checkJs: true }, [reassignmentError]],
		["does not check", { allowJs: true, checkJs: false }, []],
		["does not check", {}, []],
	])(
		"%s the types of a plain script with %o",
		(_, compilerOptions, expected) => {
			expect(
				createTypeErrorCollector(compilerOptions)(
					"a.svelte",
					`<script>${reassignment}`,
				),
			).toEqual(expected);
		},
	);

	it("checks a script as TypeScript only while its lang is ts", () => {
		const collectTypeErrors = createTypeErrorCollector();
		const plain = `<script>${reassignment}`;
		const typed = `<script lang="ts">${reassignment}`;

		expect(
			[plain, typed, plain].map((sourceText) =>
				collectTypeErrors("a.svelte", sourceText),
			),
		).toEqual([[], [reassignmentError], []]);
	});
});
