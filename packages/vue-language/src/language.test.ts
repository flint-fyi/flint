import "./language.ts";

import { describe, expect, it, vi } from "vitest";

import { createVFSLinterHost, type LinterHost } from "@flint.fyi/core";
import { createReportSnapshot } from "@flint.fyi/rule-tester";
import { typescriptLanguage } from "@flint.fyi/typescript-language";

const filePathAbsolute = "/root/a.vue";

function collectReports(sourceText: string) {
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

	return {
		directives: file.directives,
		languageReports: file.getLanguageReports?.(host) ?? [],
		reports: file.reports ?? [],
	};
}

describe("vueLanguage", () => {
	it("marks parse diagnostics as syntax reports and others as semantic reports", () => {
		const sourceText = `<script setup lang="ts">
const a: string = 1;
try {}
</script>
`;
		const reports = collectReports(sourceText).languageReports.map(
			({ code, kind }) => ({ code, kind }),
		);

		expect(reports.filter(({ kind }) => kind === "syntax")).toEqual([
			{ code: "TS1472", kind: "syntax" },
		]);
		expect(reports).toContainEqual({ code: "TS2322", kind: "semantic" });
	});

	it("reports a directive without a selection", () => {
		const sourceText = "<!-- flint-disable-file -->\n<p>Text</p>\n";

		const actual = collectReports(sourceText);

		expect(actual.directives).toEqual([]);
		expect(createReportSnapshot(sourceText, actual.reports))
			.toMatchInlineSnapshot(`
			<!-- flint-disable-file -->
			~~~~~~~~~~~~~~~~~~~~~~~~~~~
			Comment directive "disable-file" needs to select rule(s).
			<p>Text</p>
		`);
	});
});
