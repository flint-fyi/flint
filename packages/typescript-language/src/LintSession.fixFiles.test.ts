import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import {
	createEphemeralLinterHost,
	createLanguage,
	createRelayFileSystemWatcher,
	getFileVisitorSubscriptions,
	HostLintSession,
	RuleCreator,
	withRelayFileSystemWatcher,
} from "@flint.fyi/core";
import { createDiskBackedLinterHost } from "@flint.fyi/core/node";
import { normalizePath } from "@flint.fyi/utils";

import { typescriptLanguage } from "./language.ts";

const packageJsonLanguage = createLanguage<{ text: string }>({
	about: { name: "package.json" },
	createFileFactory: () => ({
		createFile: (about) => ({
			about,
			runFileVisitors({ enter }): void {
				for (const subscription of getFileVisitorSubscriptions(enter, "text") ??
					[]) {
					subscription(about.sourceText);
				}
			},
			services: {},
		}),
	}),
});

const ruleCreator = new RuleCreator({
	docs: (ruleId) => `https://example.com/${ruleId}`,
	pluginId: "test",
	presets: [],
});

const shorthandRepository = `"github:a/b"`;

const repositoryShorthandRule = ruleCreator.createRule(packageJsonLanguage, {
	about: { description: "Expands repository shorthands", id: "repository" },
	messages: {
		shorthand: { primary: "Shorthand", secondary: [], suggestions: [] },
	},
	setup: (context) => ({
		visitors: {
			text(sourceText): void {
				const begin = sourceText.indexOf(shorthandRepository);
				if (begin === -1) {
					return;
				}

				const range = { begin, end: begin + shorthandRepository.length };
				context.report({
					fix: { range, text: `{ "url": "https://github.com/a/b" }` },
					message: "shorthand",
					range,
				});
			},
		},
	}),
});

const typescriptRule = ruleCreator.createRule(typescriptLanguage, {
	about: { description: "Reports nothing", id: "typescript" },
	messages: {},
	setup: () => ({ visitors: {} }),
});

describe("HostLintSession.fixFiles with TypeScript", () => {
	let directory: string;

	beforeEach(async () => {
		directory = await fs.mkdtemp(path.join(os.tmpdir(), "flint-fixing-"));
	});

	afterEach(async () => {
		await fs.rm(directory, { force: true, recursive: true });
	});

	it("re-checks TypeScript files that import a fixed package.json", async () => {
		await Promise.all(
			Object.entries({
				"esm.ts": [
					`import packageJson from "./package.json" with { type: "json" };`,
					`export const url: string = packageJson.repository.url;`,
				].join("\n"),
				"package.json": `{ "repository": ${shorthandRepository}, "type": "module" }`,
				"require.cts": [
					`import packageJson = require("./package.json");`,
					`export const url: string = packageJson.repository.url;`,
				].join("\n"),
				"tsconfig.json": JSON.stringify({
					compilerOptions: {
						module: "nodenext",
						noEmit: true,
						resolveJsonModule: true,
						strict: true,
						types: [],
					},
				}),
			}).map(async ([fileName, text]) => {
				await fs.writeFile(path.join(directory, fileName), text);
			}),
		);

		const host = createEphemeralLinterHost(
			createDiskBackedLinterHost(directory),
		);
		using session = await HostLintSession.create(
			{
				filePath: path.join(directory, "flint.config.ts"),
				use: [
					{ files: ["*.ts", "*.cts"], rules: [typescriptRule] },
					{ files: ["package.json"], rules: [repositoryShorthandRule] },
				],
			},
			withRelayFileSystemWatcher(
				host,
				createRelayFileSystemWatcher(host, {
					directoryPath: host.getCurrentDirectory(),
					ignoredPaths: [],
				}),
			),
		);
		const { changed } = await session.fixFiles(
			(await session.lint()).allFileResults,
			{ requestedSuggestions: new Set() },
		);
		const results = { ...session.getResults(), changed };

		expect(results.changed).toEqual(
			new Set([normalizePath(path.join(directory, "package.json"))]),
		);
		expect(
			Object.fromEntries(
				Array.from(results.allFileResults, ([filePath, fileResults]) => [
					path.basename(filePath),
					fileResults.languageReports.map(({ code }) => code),
				]),
			),
		).toEqual({ "esm.ts": [], "package.json": [], "require.cts": [] });
	});
});
