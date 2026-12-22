import { statSync } from "node:fs";
import path from "node:path";
import { Writable } from "node:stream";
import { pathToFileURL } from "node:url";

import { TextDocument } from "vscode-languageserver-textdocument";
import {
	CodeActionKind,
	createConnection,
	DidChangeWatchedFilesNotification,
	TextDocuments,
	TextDocumentSyncKind,
	type CodeAction,
	type CodeActionContext,
	type CodeActionParams,
	type InitializeParams,
} from "vscode-languageserver/node";

import {
	commonlyIgnoredPaths,
	configFileNameCandidates,
	createVFSLinterHost,
	findConfigFileName,
	isConfig,
	LintSession,
	validateConfigDefinition,
	withFileSystemWatcher,
	type FileResults,
	type VFSLinterHost,
} from "@flint.fyi/core";
import { createDiskBackedLinterHost } from "@flint.fyi/core/node";
import { normalizePath } from "@flint.fyi/utils";

import {
	createCodeActions,
	createFixAllAction,
	fixAllCodeActionKind,
} from "./codeActions.ts";
import { createLspFileSystemWatcher } from "./createLspFileSystemWatcher.ts";
import { mapFileResultsToDiagnostics } from "./diagnostics.ts";
import { filePathToUri } from "./filePathToUri.ts";
import { uriToFilePath } from "./uriToFilePath.ts";

const LINT_DEBOUNCE_MS = 250;
const CONFIG_RELOAD_QUERY_PARAMETER = "flintLspCacheBust";
const STATUS_NOTIFICATION = "flint/status";

export function startServer(): void {
	// The protocol writes through the original stdout writer
	// because process.stdout.write is redirected to stderr below,
	// which keeps console output from configs and plugins out of the protocol stream.
	const writeToStdout = process.stdout.write.bind(process.stdout);
	const connection = createConnection(
		process.stdin,
		new Writable({
			write(chunk: Buffer, _encoding, callback) {
				writeToStdout(chunk, callback);
			},
		}),
	);
	process.stdout.write = process.stderr.write.bind(process.stderr);

	const documents = new TextDocuments(TextDocument);
	const lintedDocumentVersions = new Map<string, ReadonlyMap<string, number>>();
	const pendingFilePaths = new Set<string>();

	let configError: string | undefined;
	let currentTask: Promise<void> = Promise.resolve();
	let debounceTimer: NodeJS.Timeout | undefined;
	let documentChangesSupported = false;
	let lastFileScanTime = 0;
	let lintSession: LintSession | undefined;
	let rebuildPending = false;
	let reportedError: string | undefined;
	let statusNotificationSupported = false;
	let watchedFilesRegistrationSupported = false;
	let watchedFilesSubscription: Disposable | undefined;
	let workspace: undefined | { root: string; vfsHost: VFSLinterHost };
	let workspaceRoot: string | undefined;

	connection.onInitialize((initializeParams: InitializeParams) => {
		workspaceRoot = getWorkspaceRoot(initializeParams);
		documentChangesSupported =
			initializeParams.capabilities.workspace?.workspaceEdit
				?.documentChanges === true;
		watchedFilesRegistrationSupported =
			initializeParams.capabilities.workspace?.didChangeWatchedFiles
				?.dynamicRegistration === true;
		statusNotificationSupported = requestsStatusNotification(initializeParams);

		return {
			capabilities: {
				codeActionProvider: {
					codeActionKinds: [CodeActionKind.QuickFix, fixAllCodeActionKind],
				},
				textDocumentSync: TextDocumentSyncKind.Incremental,
			},
		};
	});

	connection.onInitialized(() => {
		if (!workspaceRoot) {
			connection.console.error("No workspace root provided.");
			return;
		}

		const root = workspaceRoot;
		const fileSystemWatcher = createLspFileSystemWatcher(connection);
		workspace = {
			root,
			vfsHost: createVFSLinterHost({
				baseHost: withFileSystemWatcher(
					createDiskBackedLinterHost(root),
					fileSystemWatcher,
				),
			}),
		};
		watchedFilesSubscription = fileSystemWatcher.watchDirectorySync(
			root,
			(filePath, event) => {
				if (event !== "changed" || isConfigFile(filePath, root)) {
					requestRebuild();
				} else if (!getOpenDocumentVersions().has(filePath)) {
					requestLint(filePath);
				}
			},
			{ ignoredPaths: commonlyIgnoredPaths, recursive: true },
		);

		if (watchedFilesRegistrationSupported) {
			connection.client
				.register(DidChangeWatchedFilesNotification.type, {
					watchers: [{ globPattern: "**/*" }],
				})
				.catch((error: unknown) => {
					connection.console.error(
						`Could not watch workspace files: ${String(error)}`,
					);
				});
		}

		requestRebuild();
	});

	function getOpenDocumentVersions() {
		const documentVersions = new Map<string, number>();
		for (const document of documents.all()) {
			const filePath = uriToFilePath(document.uri);
			if (filePath) {
				documentVersions.set(filePath, document.version);
			}
		}

		return documentVersions;
	}

	function requestRebuild() {
		rebuildPending = true;
		scheduleLint();
	}

	function requestLint(filePath: string) {
		pendingFilePaths.add(normalizePath(filePath));
		scheduleLint();
	}

	function scheduleLint() {
		clearTimeout(debounceTimer);
		debounceTimer = setTimeout(queueLint, LINT_DEBOUNCE_MS);
	}

	function queueLint(): void {
		currentTask = currentTask
			.then(lintPending)
			.then(() => reportStatus(configError))
			.catch(async (error: unknown) => {
				const message = getErrorMessage(error);
				connection.console.error(`Lint error: ${message}`);
				await reportStatus(message);
			});
	}

	async function reportStatus(error: string | undefined): Promise<void> {
		if (!statusNotificationSupported || error === reportedError) {
			return;
		}

		reportedError = error;
		await connection.sendNotification(STATUS_NOTIFICATION, { error });
	}

	async function lintPendingNow(): Promise<void> {
		clearTimeout(debounceTimer);
		if (pendingFilePaths.size || rebuildPending) {
			queueLint();
		}

		await currentTask;
	}

	async function lintPending() {
		const previousFilePaths =
			rebuildPending && new Set(lintSession?.storedResults.keys());
		if (previousFilePaths) {
			rebuildPending = false;
			configError = undefined;
			try {
				await rebuildSession(previousFilePaths);
			} catch (error) {
				configError = getErrorMessage(error);
				throw error;
			}
		}

		const filePaths = new Set(pendingFilePaths);
		pendingFilePaths.clear();
		const documentVersions = getOpenDocumentVersions();

		const results =
			lintSession && filePaths.size
				? await lintSession.lintChangedFiles(filePaths, {
						onResults: (filesResults) =>
							publishResults(filesResults, documentVersions),
					})
				: new Map<string, FileResults>();

		if (previousFilePaths) {
			await clearDiagnostics(previousFilePaths.difference(results));
		}
	}

	async function rebuildSession(previousFilePaths: Set<string>) {
		if (!workspace) {
			return;
		}

		lastFileScanTime = Date.now();
		const configFileName = await findConfigFileName(workspace.vfsHost);
		const nextLintSession = configFileName
			? await LintSession.create(
					await loadConfigDefinition(workspace.root, configFileName),
					workspace.vfsHost,
				)
			: undefined;

		lintSession?.[Symbol.dispose]();
		lintSession = nextLintSession;

		if (!configFileName) {
			configError = `No flint.config.* found in ${workspace.root}`;
			connection.console.error(configError);
			return;
		}

		connection.console.info(`Flint LSP loaded config: ${configFileName}`);

		for (const filePath of [
			...getOpenDocumentVersions().keys(),
			...previousFilePaths,
		]) {
			pendingFilePaths.add(filePath);
		}
	}

	async function publishResults(
		filesResults: Map<string, FileResults>,
		documentVersions: ReadonlyMap<string, number>,
	) {
		await Promise.all(
			Array.from(filesResults, ([filePath, fileResults]) => {
				lintedDocumentVersions.set(filePath, documentVersions);

				return connection.sendDiagnostics({
					diagnostics: mapFileResultsToDiagnostics(
						fileResults,
						getDocument(filePath),
					),
					uri: filePathToUri(filePath),
				});
			}),
		);
	}

	async function clearDiagnostics(filePaths: Set<string>) {
		await Promise.all(
			Array.from(filePaths, (filePath) => {
				lintedDocumentVersions.delete(filePath);
				return connection.sendDiagnostics({
					diagnostics: [],
					uri: filePathToUri(filePath),
				});
			}),
		);
	}

	function getDocument(filePath: string) {
		const sourceText = workspace?.vfsHost.readFileSync(filePath);
		return sourceText == null
			? undefined
			: TextDocument.create(
					filePathToUri(filePath),
					"plaintext",
					0,
					sourceText,
				);
	}

	documents.onDidOpen(({ document }) => {
		const filePath = uriToFilePath(document.uri);
		if (!workspace || !filePath) {
			return;
		}

		if (
			workspace.vfsHost.fileTypeSync(filePath) === undefined ||
			isMissingFromLastFileScan(filePath)
		) {
			requestRebuild();
		}
	});

	// Clients can report a created file only after it was opened, edited, and saved.
	// Other files the session does not know are ones the config does not include,
	// and rebuilding for each of those would relint every open file.
	function isMissingFromLastFileScan(filePath: string): boolean {
		if (lintSession?.hasFilePath(filePath)) {
			return false;
		}

		const stats = statSync(filePath, { throwIfNoEntry: false });
		return stats !== undefined && stats.ctimeMs >= lastFileScanTime;
	}

	documents.onDidChangeContent((change) => {
		const filePath = uriToFilePath(change.document.uri);
		if (!workspace || !filePath) {
			return;
		}

		workspace.vfsHost.vfsUpsertFile(filePath, change.document.getText());
		requestLint(filePath);
	});

	documents.onDidClose((event) => {
		const filePath = uriToFilePath(event.document.uri);
		if (!workspace || !filePath) {
			return;
		}

		workspace.vfsHost.vfsDeleteFile(filePath);
		if (workspace.vfsHost.fileTypeSync(filePath) === undefined) {
			requestRebuild();
		} else {
			requestLint(filePath);
		}
	});

	connection.onCodeAction((codeActionParams) =>
		requestsFixAll(codeActionParams.context)
			? lintPendingNow().then(() => createFileCodeActions(codeActionParams))
			: createFileCodeActions(codeActionParams),
	);

	function createFileCodeActions({
		context,
		textDocument,
	}: CodeActionParams): CodeAction[] {
		const filePath = uriToFilePath(textDocument.uri);
		const documentVersions = filePath && lintedDocumentVersions.get(filePath);
		const fileResults = filePath && lintSession?.storedResults.get(filePath);

		if (!documentVersions || !fileResults || !workspace) {
			return [];
		}

		const options = {
			...(documentChangesSupported && { documentVersions }),
			getDocument,
			workspaceRoot: workspace.root,
		};
		const { reports } = fileResults;
		const fixAllAction =
			requestsFixAll(context) &&
			documentVersions.get(filePath) ===
				getOpenDocumentVersions().get(filePath) &&
			createFixAllAction(filePath, reports, options);

		return [
			...(requestsQuickFixes(context)
				? createCodeActions(filePath, context, reports, options)
				: []),
			...(fixAllAction ? [fixAllAction] : []),
		];
	}

	connection.onShutdown(() => {
		clearTimeout(debounceTimer);
		watchedFilesSubscription?.[Symbol.dispose]();
		lintSession?.[Symbol.dispose]();
	});

	documents.listen(connection);
	connection.listen();
}

function coversKind(requestedKind: string, kind: string): boolean {
	return (
		!requestedKind ||
		requestedKind === kind ||
		kind.startsWith(`${requestedKind}.`)
	);
}

function getErrorMessage(error: unknown): string {
	return error instanceof Error ? error.message : String(error);
}

function getWorkspaceRoot(initializeParams: InitializeParams) {
	const legacyInitializeParams = initializeParams as unknown as {
		rootPath?: null | string;
		rootUri?: null | string;
	};
	const uri =
		initializeParams.workspaceFolders?.[0]?.uri ??
		legacyInitializeParams.rootUri;

	return uri
		? uriToFilePath(uri)
		: (legacyInitializeParams.rootPath ?? undefined);
}

function isConfigFile(filePath: string, workspaceRoot: string) {
	return configFileNameCandidates.includes(
		normalizePath(path.relative(workspaceRoot, filePath)),
	);
}

async function loadConfigDefinition(root: string, configFileName: string) {
	const configUrl = pathToFileURL(path.join(root, configFileName));
	configUrl.searchParams.set(
		CONFIG_RELOAD_QUERY_PARAMETER,
		Date.now().toString(),
	);

	const { default: config } = (await import(configUrl.href)) as {
		default: unknown;
	};

	if (!isConfig(config)) {
		throw new Error(`${configFileName} does not export a Flint config.`);
	}

	const validationError = validateConfigDefinition(
		config.definition,
		configFileName,
	);

	if (validationError) {
		throw new Error(validationError);
	}

	return {
		...config.definition,
		filePath: configFileName,
	};
}

function requestsFixAll({ only }: CodeActionContext): boolean {
	return !!only?.some((requestedKind) =>
		coversKind(requestedKind, fixAllCodeActionKind),
	);
}

function requestsQuickFixes({ only }: CodeActionContext): boolean {
	return (
		!only ||
		only.some((requestedKind) =>
			coversKind(requestedKind, CodeActionKind.QuickFix),
		)
	);
}

function requestsStatusNotification({
	initializationOptions,
}: InitializeParams): boolean {
	const options = initializationOptions as
		undefined | { statusNotification?: boolean };
	return options?.statusNotification === true;
}
