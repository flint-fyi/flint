import path from "node:path";
import { pathToFileURL } from "node:url";

import { describe, expect, it } from "vitest";
import { TextDocument } from "vscode-languageserver-textdocument";
import type { CodeActionContext } from "vscode-languageserver/node";

import type { FileReport } from "@flint.fyi/core";
import { normalizePath } from "@flint.fyi/utils";

import {
	createCodeActions,
	createFixAllAction,
	fixAllCodeActionKind,
} from "./codeActions.ts";

describe(createCodeActions, () => {
	it("sends edits for the document versions that were linted", () => {
		const workspaceRoot = normalizePath(path.resolve("workspace"));
		const sourceFilePath = `${workspaceRoot}/src/file.ts`;
		const targetFilePath = `${workspaceRoot}/cspell.json`;
		const documents = new Map([
			[
				sourceFilePath,
				TextDocument.create("file:///source", "typescript", 0, "const typo;"),
			],
			[targetFilePath, TextDocument.create("file:///target", "json", 0, "{}")],
		]);
		const range = {
			begin: { column: 6, line: 0, raw: 6 },
			end: { column: 10, line: 0, raw: 10 },
		};

		const actions = createCodeActions(
			sourceFilePath,
			{
				diagnostics: [
					{
						code: "spelling/cspell",
						message: "Unknown word.",
						range: {
							end: { character: 10, line: 0 },
							start: { character: 6, line: 0 },
						},
						source: "flint",
					},
				],
			},
			[
				{
					about: { id: "spelling/cspell" },
					fix: [{ range: { begin: 6, end: 10 }, text: "word" }],
					message: { primary: "Unknown word.", secondary: [], suggestions: [] },
					range,
					suggestions: [
						{
							files: {
								"cspell.json": [{ range: { begin: 0, end: 2 }, text: "[]" }],
							},
							id: "addWordToWords",
						},
					],
				},
			],
			{
				documentVersions: new Map([[sourceFilePath, 3]]),
				getDocument: (filePath) => documents.get(filePath),
				workspaceRoot,
			},
		);

		expect(actions.slice(0, 2).map(({ edit }) => edit)).toEqual([
			{
				documentChanges: [
					{
						edits: [
							{
								newText: "word",
								range: {
									end: { character: 10, line: 0 },
									start: { character: 6, line: 0 },
								},
							},
						],
						textDocument: {
							uri: pathToFileURL(sourceFilePath).href,
							version: 3,
						},
					},
				],
			},
			{
				documentChanges: [
					{
						edits: [
							{
								newText: "[]",
								range: {
									end: { character: 2, line: 0 },
									start: { character: 0, line: 0 },
								},
							},
						],
						textDocument: {
							uri: pathToFileURL(targetFilePath).href,
							version: null,
						},
					},
				],
			},
		]);
	});

	it("creates fixes and suggestion edits", () => {
		const workspaceRoot = path.resolve("workspace");
		const sourceFilePath = normalizePath(
			path.join(workspaceRoot, "src/file.ts"),
		);
		const targetFilePath = normalizePath(
			path.join(workspaceRoot, "cspell.json"),
		);
		const sourceUri = pathToFileURL(sourceFilePath).href;
		const targetUri = pathToFileURL(targetFilePath).href;
		const sourceDocument = TextDocument.create(
			sourceUri,
			"typescript",
			0,
			"const typo = true;\n",
		);
		const targetDocument = TextDocument.create(targetUri, "json", 0, "{}");
		const report: FileReport = {
			about: {
				id: "spelling/cspell",
			},
			fix: [
				{
					range: { begin: 6, end: 10 },
					text: "word",
				},
			],
			message: {
				primary: "Forbidden or unknown word.",
				secondary: [],
				suggestions: [],
			},
			range: {
				begin: { column: 6, line: 0, raw: 6 },
				end: { column: 10, line: 0, raw: 10 },
			},
			suggestions: [
				{
					files: {
						"cspell.json": [
							{
								range: { begin: 0, end: 2 },
								text: '{"words":["typo"]}',
							},
						],
					},
					id: "addWordToWords",
				},
				{
					files: {
						"empty.json": [],
					},
					id: "empty",
				},
				{
					id: "replaceWord",
					range: { begin: 6, end: 10 },
					text: "word",
				},
			],
		};
		const context: CodeActionContext = {
			diagnostics: [
				{
					code: "spelling/cspell",
					message: "Forbidden or unknown word.",
					range: {
						end: { character: 10, line: 0 },
						start: { character: 6, line: 0 },
					},
					source: "flint",
				},
				{
					code: "spelling/cspell",
					message: "Forbidden or unknown word.",
					range: {
						end: { character: 10, line: 0 },
						start: { character: 6, line: 0 },
					},
					source: "flint/typescript",
				},
				{
					code: "spelling/other",
					message: "Other report.",
					range: {
						end: { character: 10, line: 0 },
						start: { character: 6, line: 0 },
					},
					source: "flint",
				},
			],
		};

		const documents = new Map([
			[sourceFilePath, sourceDocument],
			[targetFilePath, targetDocument],
		]);
		const actions = createCodeActions(sourceFilePath, context, [report], {
			getDocument: (filePath) => documents.get(filePath),
			workspaceRoot,
		});

		const replaceWordEdit = {
			changes: {
				[sourceUri]: [
					{
						newText: "word",
						range: {
							end: { character: 10, line: 0 },
							start: { character: 6, line: 0 },
						},
					},
				],
			},
		};

		expect(actions.map(({ title }) => title)).toEqual([
			"Fix: Forbidden or unknown word.",
			"Suggestion: addWordToWords",
			"Suggestion: replaceWord",
			"Disable spelling/cspell for this line",
			"Disable spelling/cspell for the entire file",
		]);
		expect(actions[0]?.edit).toEqual(replaceWordEdit);
		expect(actions[1]?.edit).toEqual({
			changes: {
				[targetUri]: [
					{
						newText: '{"words":["typo"]}',
						range: {
							end: { character: 2, line: 0 },
							start: { character: 0, line: 0 },
						},
					},
				],
			},
		});
		expect(actions[2]?.edit).toEqual(replaceWordEdit);

		documents.delete(targetFilePath);

		expect(
			createCodeActions(sourceFilePath, context, [report], {
				getDocument: (filePath) => documents.get(filePath),
				workspaceRoot,
			}),
		).toHaveLength(4);
	});
});

describe("disable actions", () => {
	function createRuleReport(id: string, begin: number): FileReport {
		return {
			about: { id },
			message: { primary: "Example.", secondary: [], suggestions: [] },
			range: {
				begin: { column: begin, line: 0, raw: begin },
				end: { column: begin + 1, line: 0, raw: begin + 1 },
			},
		};
	}

	function createDiagnostic(code: string, begin: number) {
		return {
			code,
			message: "Example.",
			range: {
				end: { character: begin + 1, line: 0 },
				start: { character: begin, line: 0 },
			},
			source: "flint",
		};
	}

	function createDisableActionTitles(filePath: string) {
		return createCodeActions(
			filePath,
			{
				diagnostics: [
					createDiagnostic("plugin/rule", 0),
					createDiagnostic("plugin/rule", 2),
					createDiagnostic("commentDirectiveUnused", 4),
				],
			},
			[
				createRuleReport("plugin/rule", 0),
				createRuleReport("plugin/rule", 2),
				createRuleReport("commentDirectiveUnused", 4),
			],
			{
				getDocument: () =>
					TextDocument.create("file:///file", "plaintext", 0, "a b c;\n"),
				workspaceRoot: path.resolve("workspace"),
			},
		).map(({ title }) => title);
	}

	it("offers each rule's disable actions once per line and skips directive reports", () => {
		expect(createDisableActionTitles("file.ts")).toEqual([
			"Disable plugin/rule for this line",
			"Disable plugin/rule for the entire file",
		]);
	});

	it("offers no disable actions for files without directive comments", () => {
		expect(createDisableActionTitles("file.json")).toEqual([]);
	});
});

describe(createFixAllAction, () => {
	const filePath = normalizePath(path.resolve("workspace/src/file.ts"));
	const document = TextDocument.create(
		"file:///file",
		"typescript",
		0,
		"const first = second;",
	);

	function createReport(fix?: FileReport["fix"]): FileReport {
		return {
			about: { id: "example" },
			fix,
			message: { primary: "Example.", secondary: [], suggestions: [] },
			range: {
				begin: { column: 0, line: 0, raw: 0 },
				end: { column: 5, line: 0, raw: 5 },
			},
			suggestions: [{ id: "suggested", range: { begin: 0, end: 5 }, text: "" }],
		};
	}

	it("combines every report's fixes without overlapping edits", () => {
		const action = createFixAllAction(
			filePath,
			[
				createReport([{ range: { begin: 0, end: 5 }, text: "let" }]),
				createReport([{ range: { begin: 3, end: 11 }, text: "overlap" }]),
				createReport(),
				createReport([{ range: { begin: 14, end: 20 }, text: "third" }]),
			],
			{
				documentVersions: new Map([[filePath, 4]]),
				getDocument: () => document,
				workspaceRoot: path.resolve("workspace"),
			},
		);

		expect(action).toEqual({
			edit: {
				documentChanges: [
					{
						edits: [
							{
								newText: "let",
								range: {
									end: { character: 5, line: 0 },
									start: { character: 0, line: 0 },
								},
							},
							{
								newText: "third",
								range: {
									end: { character: 20, line: 0 },
									start: { character: 14, line: 0 },
								},
							},
						],
						textDocument: {
							uri: pathToFileURL(filePath).href,
							version: 4,
						},
					},
				],
			},
			kind: fixAllCodeActionKind,
			title: "Apply non-conflicting Flint fixes in one pass",
		});
	});

	function applyFixAll(reports: FileReport[]): string {
		const action = createFixAllAction(filePath, reports, {
			getDocument: () => document,
			workspaceRoot: path.resolve("workspace"),
		});

		return TextDocument.applyEdits(
			document,
			Object.values(action?.edit?.changes ?? {}).flat(),
		);
	}

	it("keeps only the first insert at the same position", () => {
		expect(
			applyFixAll([
				createReport([{ range: { begin: 0, end: 0 }, text: "/* first */" }]),
				createReport([{ range: { begin: 0, end: 0 }, text: "/* second */" }]),
			]),
		).toBe("/* first */const first = second;");
	});

	it("prefers an insert over a replacement that starts at the same position", () => {
		expect(
			applyFixAll([
				createReport([{ range: { begin: 6, end: 11 }, text: "renamed" }]),
				createReport([{ range: { begin: 6, end: 6 }, text: "/* note */" }]),
			]),
		).toBe("const /* note */first = second;");
	});

	it("returns undefined when no report has a fix", () => {
		expect(
			createFixAllAction(filePath, [createReport()], {
				getDocument: () => document,
				workspaceRoot: path.resolve("workspace"),
			}),
		).toBeUndefined();
	});
});
