import "./language.ts";

import { describe, expect, it, vi } from "vitest";

import { createVFSLinterHost, type LinterHost } from "@flint.fyi/core";
import { typescriptLanguage } from "@flint.fyi/typescript-language";

const filePathAbsolute = "/root/a.astro";

function collectDirectives(sourceText: string) {
	const vfs = createVFSLinterHost({ caseSensitive: true, cwd: "/root" });
	vfs.vfsUpsertFile(
		"/root/tsconfig.json",
		JSON.stringify({ files: ["a.astro"] }),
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

describe("astroLanguage", () => {
	it.each([
		["starts the file", "<!-- flint-disable-file a/b -->\n<p>Text</p>\n"],
		[
			"follows a comment",
			"<!-- note -->\n<!-- flint-disable-file a/b -->\n<p>Text</p>\n",
		],
		[
			"follows a comment and precedes frontmatter",
			"<!-- note -->\n<!-- flint-disable-file a/b -->\n---\nconst a = 1;\n---\n<p>Text</p>\n",
		],
		[
			"follows a doctype",
			"<!doctype html>\n<!-- flint-disable-file a/b -->\n<html></html>\n",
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
			"frontmatter",
			"---\nconst a = 1;\n---\n<!-- flint-disable-file a/b -->\n<p>Text</p>\n",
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
});
