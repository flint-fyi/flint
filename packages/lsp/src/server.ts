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
	type InitializeParams,
} from "vscode-languageserver/node";

import {
	commonlyIgnoredPaths,
	configFileNameCandidates,
	createVFSLinterHost,
	findConfigFileName,
	getInstallMarkerPaths,
	HostLintSession,
	isConfig,
	validateConfigDefinition,
	withFileSystemWatcher,
	type FileResults,
	type LintSession,
	type VFSLinterHost,
} from "@flint.fyi/core";
import { createDiskBackedLinterHost } from "@flint.fyi/core/node";
import { normalizePath } from "@flint.fyi/utils";

import { createCodeActions } from "./codeActions.ts";
import { createLspFileSystemWatcher } from "./createLspFileSystemWatcher.ts";
import { mapFileResultsToDiagnostics } from "./diagnostics.ts";
import { filePathToUri } from "./filePathToUri.ts";
import { uriToFilePath } from "./uriToFilePath.ts";

const LINT_DEBOUNCE_MS = 250;
const CONFIG_RELOAD_QUERY_PARAMETER = "flintLspCacheBust";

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

	let currentTask: Promise<void> = Promise.resolve();
	let debounceTimer: NodeJS.Timeout | undefined;
	let documentChangesSupported = false;
	let lintSession: LintSession | undefined;
	let rebuildPending = false;
	let watchedFilesRegistrationSupported = false;
	let installMarkerSubscriptions: Disposable[] = [];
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

		return {
			capabilities: {
				codeActionProvider: {
					codeActionKinds: [CodeActionKind.QuickFix],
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
		// The workspace watcher ignores node_modules, which holds most install state files.
		// An install can change any file's resolutions, so the session's programs start over.
		const installMarkerPaths = getInstallMarkerPaths(workspace.vfsHost);
		installMarkerSubscriptions = installMarkerPaths.map((filePath) =>
			fileSystemWatcher.watchFileSync(filePath, requestRebuild, {
				ignoredPaths: [],
			}),
		);

		if (watchedFilesRegistrationSupported) {
			connection.client
				.register(DidChangeWatchedFilesNotification.type, {
					watchers: [
						{ globPattern: "**/*" },
						...installMarkerPaths.map((globPattern) => ({ globPattern })),
					],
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
		debounceTimer = setTimeout(() => {
			currentTask = currentTask.then(lintPending).catch((error: unknown) => {
				connection.console.error(
					`Lint error: ${error instanceof Error ? error.message : String(error)}`,
				);
			});
		}, LINT_DEBOUNCE_MS);
	}

	async function lintPending() {
		const previousFilePaths =
			rebuildPending && new Set(lintSession?.storedResults.keys());
		if (previousFilePaths) {
			rebuildPending = false;
			await rebuildSession(previousFilePaths);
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

		const configFileName = await findConfigFileName(workspace.vfsHost);
		const nextLintSession = configFileName
			? await HostLintSession.create(
					await loadConfigDefinition(workspace.root, configFileName),
					workspace.vfsHost,
				)
			: undefined;

		lintSession?.[Symbol.dispose]();
		lintSession = nextLintSession;

		if (!configFileName) {
			connection.console.error(`No flint.config.* found in ${workspace.root}`);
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

		if (workspace.vfsHost.fileTypeSync(filePath) === undefined) {
			requestRebuild();
		}
	});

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

	connection.onCodeAction((codeActionParams) => {
		const filePath = uriToFilePath(codeActionParams.textDocument.uri);
		const documentVersions = filePath && lintedDocumentVersions.get(filePath);
		const fileResults = filePath && lintSession?.storedResults.get(filePath);

		if (!documentVersions || !fileResults || !workspace) {
			return [];
		}

		return createCodeActions(
			filePath,
			codeActionParams.context,
			fileResults.reports,
			{
				...(documentChangesSupported && { documentVersions }),
				getDocument,
				workspaceRoot: workspace.root,
			},
		);
	});

	connection.onShutdown(() => {
		clearTimeout(debounceTimer);
		watchedFilesSubscription?.[Symbol.dispose]();
		for (const subscription of installMarkerSubscriptions) {
			subscription[Symbol.dispose]();
		}
		lintSession?.[Symbol.dispose]();
	});

	documents.listen(connection);
	connection.listen();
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
