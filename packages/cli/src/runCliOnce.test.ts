import { resolveFormatter, type Formatter } from "formatly";
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
	createLanguage,
	createVFSLinterHost,
	RuleCreator,
	type VFSLinterHost,
} from "@flint.fyi/core";

import { loadConfigDefinition } from "./loadConfigDefinition.ts";
import type { OptionsValues } from "./options.ts";
import { runCliOnce } from "./runCliOnce.ts";

vi.mock("formatly", () => ({ resolveFormatter: vi.fn() }));

vi.mock("./loadConfigDefinition.ts", () => ({ loadConfigDefinition: vi.fn() }));

const formatText = vi.fn<Formatter["formatText"]>();

const language = createLanguage<object>({
	about: { name: "Test" },
	createFileFactory: () => ({
		createFile: (about) => ({
			about,
			runFileVisitors: vi.fn(),
			services: {},
		}),
	}),
});

const rule = new RuleCreator({
	docs: (ruleId) => `https://example.com/${ruleId}`,
	pluginId: "test",
	presets: [],
}).createRule(language, {
	about: { description: "Test rule.", id: "test" },
	messages: {},
	setup: () => ({}),
});

describe(runCliOnce, () => {
	beforeEach(() => {
		formatText.mockReset().mockResolvedValue({ formatted: "formatted" });
		vi.mocked(resolveFormatter).mockResolvedValue({
			checker: vi.fn(),
			formatText,
			name: "prettier",
			runner: vi.fn(),
			testers: {
				configFile: /^\.prettierrc$/,
				formatScript: /prettier/,
				script: /prettier/,
			},
		});
		vi.mocked(loadConfigDefinition).mockResolvedValue({
			filePath: "flint.config.ts",
			use: [{ files: ["*.txt"], rules: [rule] }],
		});
	});

	it.each([false, true])(
		"skips formatting a file when the last run found it formatted with fix: %s",
		async (fix) => {
			const host = createHost({ "a.txt": "formatted" });

			expect(await run(host, { fix })).toBe(0);
			expect(formatText).toHaveBeenCalledOnce();

			expect(await run(host, { fix })).toBe(0);
			expect(formatText).toHaveBeenCalledOnce();
		},
	);

	it("keeps reporting a file when the last run found it not formatted", async () => {
		const host = createHost({ "a.txt": "dirty" });

		expect(await run(host)).toBe(1);
		expect(await run(host)).toBe(1);
		expect(formatText).toHaveBeenCalledTimes(2);
	});

	it("formats a cached file when the last run skipped formatting", async () => {
		const host = createHost({ "a.txt": "dirty" });

		expect(await run(host, { "skip-formatting": true })).toBe(0);
		expect(formatText).not.toHaveBeenCalled();

		expect(await run(host)).toBe(1);
		expect(formatText).toHaveBeenCalledOnce();
	});

	it("formats a cached file when ignoring the cache", async () => {
		const host = createHost({ "a.txt": "formatted" });

		await run(host);
		await run(host, { "cache-ignore": true });

		expect(formatText).toHaveBeenCalledTimes(2);
	});
});

function createHost(files: Record<string, string>): VFSLinterHost {
	const host = createVFSLinterHost({ caseSensitive: true, cwd: "/root" });
	host.vfsUpsertFile("flint.config.ts", "");
	host.vfsUpsertFile("package.json", "{}");
	for (const [fileName, content] of Object.entries(files)) {
		host.vfsUpsertFile(`/root/${fileName}`, content);
	}
	return host;
}

async function run(
	host: VFSLinterHost,
	values: OptionsValues = {},
): Promise<number> {
	const { exitCode } = await runCliOnce(
		host,
		"flint.config.ts",
		{ announce: vi.fn(), render: vi.fn() },
		{ "cache-location": "/root/cache.json", ...values },
	);
	return exitCode;
}
