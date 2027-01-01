import { describe, expect, it, vi } from "vitest";

import {
	createVFSLinterHost,
	HostLintSession,
	RuleCreator,
	type LinterHost,
	type LintSession,
	type VFSLinterHost,
} from "@flint.fyi/core";
import { typescriptLanguage } from "@flint.fyi/typescript-language";

import { vueLanguage } from "./language.ts";

const filePathAbsolute = "/root/a.vue";
const root = "/workspace/repository/project";
const appPath = `${root}/src/App.vue`;
const childPath = `${root}/src/Child.vue`;

const rule = new RuleCreator({
	docs: (ruleId) => `https://example.com/${ruleId}`,
	pluginId: "test",
	presets: [],
}).createRule(vueLanguage, {
	about: { description: "Visits every file.", id: "visit" },
	messages: {},
	setup() {
		return;
	},
});

describe("vueLanguage", () => {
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

	it("relints a component after a component it imports is created", async () => {
		const host = createTestHost();
		using session = await createSession(host);
		const initial = await session.lintFiles(session.allFilePaths);
		expect(getLanguageReportCodes(initial)).toContain("TS2307");

		host.vfsUpsertFile(childPath, createChild('"text"'));
		const results = await session.lintChangedFiles([childPath]);

		expect(results.has(appPath)).toBe(true);
		expect(getLanguageReportCodes(results)).not.toContain("TS2307");
	});

	it("relints a component after a component it imports changes", async () => {
		const host = createTestHost();
		host.vfsUpsertFile(childPath, createChild("1"));
		using session = await createSession(host);
		const initial = await session.lintFiles(session.allFilePaths);
		expect(getLanguageReportCodes(initial)).toContain("TS2322");
		const appResults = initial.get(appPath);
		expect(Array.from(appResults?.dependencies ?? [])).toContain(childPath);
		expect(Array.from(appResults?.missingDependencies ?? [])).not.toContain(
			`${root}/src/Child.d.vue.ts`,
		);

		host.vfsUpsertFile(childPath, createChild('"text"'));
		const results = await session.lintChangedFiles([childPath]);

		expect(results.has(appPath)).toBe(true);
		expect(getLanguageReportCodes(results)).not.toContain("TS2322");
	});
});

function createChild(value: string): string {
	return `<script lang="ts">\nexport const extra = ${value};\nexport default {};\n</script>\n`;
}

async function createSession(host: VFSLinterHost): Promise<LintSession> {
	return await HostLintSession.create(
		{
			filePath: `${root}/flint.config.ts`,
			use: [{ files: ["src/App.vue"], rules: [rule] }],
		},
		host,
	);
}

function createTestHost(): VFSLinterHost {
	const host = createVFSLinterHost({ caseSensitive: true, cwd: root });
	host.vfsUpsertFile(`${root}/flint.config.ts`, "");
	host.vfsUpsertFile(
		`${root}/package.json`,
		JSON.stringify({ type: "module" }),
	);
	host.vfsUpsertFile(
		`${root}/tsconfig.json`,
		JSON.stringify({
			compilerOptions: { module: "nodenext" },
			include: ["src"],
		}),
	);
	host.vfsUpsertFile(
		appPath,
		'<script lang="ts">\nimport { extra } from "./Child.vue";\nexport const text: string = extra;\nexport default {};\n</script>\n',
	);

	return host;
}

function getLanguageReportCodes(
	results: Map<string, { languageReports: { code?: string }[] }>,
): (string | undefined)[] {
	return Array.from(results.values()).flatMap((fileResults) =>
		fileResults.languageReports.map((report) => report.code),
	);
}
