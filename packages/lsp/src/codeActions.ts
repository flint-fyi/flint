import path from "node:path";

import type { TextDocument } from "vscode-languageserver-textdocument";
import {
	CodeActionKind,
	TextDocumentEdit,
	TextEdit,
	type CodeAction,
	type CodeActionContext,
	type Diagnostic,
	type Range,
	type WorkspaceEdit,
} from "vscode-languageserver/node";

import {
	isSuggestionForFiles,
	selectNonConflictingChanges,
	type FileChange,
	type FileReport,
} from "@flint.fyi/core";
import { normalizePath } from "@flint.fyi/utils";

import { createReportRange, FLINT_DIAGNOSTIC_SOURCE } from "./diagnostics.ts";
import { createDisableDirectiveChanges } from "./disableDirectives.ts";
import { filePathToUri } from "./filePathToUri.ts";

export const fixAllCodeActionKind = "source.fixAll.flint";

export interface CodeActionOptions {
	documentVersions?: ReadonlyMap<string, number>;
	getDocument(filePath: string): TextDocument | undefined;
	workspaceRoot: string;
}

interface ReportedDiagnostic {
	diagnostic: Diagnostic;
	report: FileReport;
}

export function createCodeActions(
	filePath: string,
	context: CodeActionContext,
	reports: readonly FileReport[],
	options: CodeActionOptions,
): CodeAction[] {
	const reportsByKey = new Map(
		reports.map((report) => [
			diagnosticKey(report.about.id, createReportRange(report)),
			report,
		]),
	);

	const reportedDiagnostics = context.diagnostics.flatMap((diagnostic) => {
		const report =
			diagnostic.source === FLINT_DIAGNOSTIC_SOURCE &&
			reportsByKey.get(diagnosticKey(diagnostic.code, diagnostic.range));

		return report ? [{ diagnostic, report }] : [];
	});

	return [
		...reportedDiagnostics.flatMap((reportedDiagnostic) =>
			createReportActions(reportedDiagnostic, filePath, options),
		),
		...createDisableActions(reportedDiagnostics, filePath, options),
	];
}

export function createFixAllAction(
	filePath: string,
	reports: readonly FileReport[],
	options: CodeActionOptions,
): CodeAction | undefined {
	const edit = createWorkspaceEdit(
		[
			[
				filePath,
				selectNonConflictingChanges(reports.map((report) => report.fix ?? [])),
			],
		],
		options,
	);

	return (
		edit && {
			edit,
			kind: fixAllCodeActionKind,
			title: "Apply non-conflicting Flint fixes in one pass",
		}
	);
}

function createAction(
	diagnostic: Diagnostic,
	title: string,
	fileChangesByFilePath: [string, readonly FileChange[] | undefined][],
	options: CodeActionOptions,
	isPreferred?: true,
): CodeAction | undefined {
	const edit = createWorkspaceEdit(fileChangesByFilePath, options);

	return (
		edit && {
			diagnostics: [diagnostic],
			edit,
			...(isPreferred && { isPreferred }),
			kind: CodeActionKind.QuickFix,
			title,
		}
	);
}

function createDisableActions(
	reportedDiagnostics: ReportedDiagnostic[],
	filePath: string,
	options: CodeActionOptions,
): CodeAction[] {
	const document = options.getDocument(filePath);
	if (!document) {
		return [];
	}

	const disableActions = new Map<string, CodeAction>();

	for (const { diagnostic, report } of reportedDiagnostics) {
		const ruleId = report.about.id;
		if (ruleId.startsWith("commentDirective")) {
			continue;
		}

		const line = diagnostic.range.start.line;
		const changes = createDisableDirectiveChanges(
			filePath,
			ruleId,
			line,
			document,
		);
		if (!changes) {
			continue;
		}

		const candidates: [string, string, FileChange | undefined][] = [
			[`${ruleId}|${line}`, `Disable ${ruleId} for this line`, changes.line],
			[ruleId, `Disable ${ruleId} for the entire file`, changes.file],
		];

		for (const [key, title, change] of candidates) {
			const action =
				change &&
				!disableActions.has(key) &&
				createAction(diagnostic, title, [[filePath, [change]]], options);
			if (action) {
				disableActions.set(key, action);
			}
		}
	}

	return [...disableActions.values()];
}

function createReportActions(
	{ diagnostic, report }: ReportedDiagnostic,
	filePath: string,
	options: CodeActionOptions,
): CodeAction[] {
	return [
		report.fix &&
			createAction(
				diagnostic,
				`Fix: ${
					typeof diagnostic.message === "string"
						? diagnostic.message
						: diagnostic.message.value
				}`,
				[[filePath, report.fix]],
				options,
				true,
			),
		...(report.suggestions ?? []).map((suggestion) =>
			createAction(
				diagnostic,
				`Suggestion: ${suggestion.id}`,
				isSuggestionForFiles(suggestion)
					? Object.entries(suggestion.files).map(
							([suggestionFilePath, fileChanges]) => [
								normalizePath(
									path.resolve(options.workspaceRoot, suggestionFilePath),
								),
								fileChanges,
							],
						)
					: [[filePath, [suggestion]]],
				options,
			),
		),
	].filter((action) => action !== undefined);
}

function createWorkspaceEdit(
	fileChangesByFilePath: [string, readonly FileChange[] | undefined][],
	options: CodeActionOptions,
): undefined | WorkspaceEdit {
	const editsByFilePath: [string, TextEdit[]][] = [];

	for (const [filePath, fileChanges] of fileChangesByFilePath) {
		if (!fileChanges?.length) {
			continue;
		}

		const document = options.getDocument(filePath);
		if (!document) {
			return undefined;
		}

		editsByFilePath.push([
			filePath,
			fileChanges.map((fileChange) =>
				TextEdit.replace(
					{
						end: document.positionAt(fileChange.range.end),
						start: document.positionAt(fileChange.range.begin),
					},
					fileChange.text,
				),
			),
		]);
	}

	if (!editsByFilePath.length) {
		return undefined;
	}

	const { documentVersions } = options;

	return documentVersions
		? {
				documentChanges: editsByFilePath.map(([filePath, edits]) =>
					TextDocumentEdit.create(
						{
							uri: filePathToUri(filePath),
							version: documentVersions.get(filePath) ?? null,
						},
						edits,
					),
				),
			}
		: {
				changes: Object.fromEntries(
					editsByFilePath.map(([filePath, edits]) => [
						filePathToUri(filePath),
						edits,
					]),
				),
			};
}

function diagnosticKey(
	code: number | string | undefined,
	{ end, start }: Range,
) {
	return [code, start.line, start.character, end.line, end.character].join("|");
}
