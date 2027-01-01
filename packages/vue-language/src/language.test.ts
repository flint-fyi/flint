import "./language.ts";

import { describe, expect, it, vi } from "vitest";

import { createVFSLinterHost, type LinterHost } from "@flint.fyi/core";
import { typescriptLanguage } from "@flint.fyi/typescript-language";

const filePathAbsolute = "/root/a.vue";

describe("vueLanguage", () => {
	it("keeps same-named files in one project when Vue files are included first", () => {
		const sourceText = `<script setup lang="ts">
const count: number = label;
</script>`;
		const vfs = createVFSLinterHost({ caseSensitive: true, cwd: "/root" });
		vfs.vfsUpsertFile(
			"/root/tsconfig.json",
			JSON.stringify({ include: ["**/*.vue", "**/*.ts"] }),
		);
		vfs.vfsUpsertFile("/root/a.ts", "declare const label: string;");
		vfs.vfsUpsertFile(filePathAbsolute, sourceText);
		using file = typescriptLanguage
			.createFileFactory({
				...vfs,
				watchDirectorySync: () => ({ [Symbol.dispose]: vi.fn() }),
				watchFileSync: () => ({ [Symbol.dispose]: vi.fn() }),
			})
			.createFile({
				filePath: filePathAbsolute,
				filePathAbsolute,
				sourceText,
			});

		expect(file.getLanguageReports?.(vfs)).toContainEqual(
			expect.objectContaining({ code: "TS2322", kind: "semantic" }),
		);
	});

	it("marks parse diagnostics as syntax reports and others as semantic reports", () => {
		const sourceText = `<script setup lang="ts">
const a: string = 1;
try {}
</script>
`;
		const vfs = createVFSLinterHost({ caseSensitive: true, cwd: "/root" });
		vfs.vfsUpsertFile(
			"/root/tsconfig.json",
			JSON.stringify({ files: ["a.vue"] }),
		);
		vfs.vfsUpsertFile(filePathAbsolute, sourceText);
		const host: LinterHost = {
			...vfs,
			watchDirectorySync: () => ({ [Symbol.dispose]: vi.fn() }),
			watchFileSync: () => ({ [Symbol.dispose]: vi.fn() }),
		};
		const factory = typescriptLanguage.createFileFactory(host);
		using file = factory.createFile({
			filePath: filePathAbsolute,
			filePathAbsolute,
			sourceText,
		});

		const reports = (file.getLanguageReports?.(host) ?? []).map(
			({ code, kind }) => ({ code, kind }),
		);

		expect(reports.filter(({ kind }) => kind === "syntax")).toEqual([
			{ code: "TS1472", kind: "syntax" },
		]);
		expect(reports).toContainEqual({ code: "TS2322", kind: "semantic" });
	});
});
