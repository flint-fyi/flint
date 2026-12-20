import path from "node:path";

import { debugForFile } from "debug-for-file";
import { SpanMap } from "typescript-native/ast";
import type { Checker, Project, Snapshot } from "typescript-native/sync";

import {
	createLanguage,
	type CharacterReportRange,
	type FileAboutData,
	type Language,
	type LanguageFileDefinition,
} from "@flint.fyi/core";
import { assert, nullThrows } from "@flint.fyi/utils";

import packageJson from "../package.json" with { type: "json" };
import { getTypeScriptContentMapperRegistrations } from "./contentMappers.ts";
import { createCachedChecker } from "./createCachedChecker.ts";
import { createNodeVisitorsForFile } from "./createNodeVisitorsForFile.ts";
import {
	createTypeScriptProjectSession,
	type TypeScriptProjectSession,
} from "./createTypeScriptProjectSession.ts";
import { parseDirectivesFromTypeScriptFile } from "./directives/parseDirectivesFromTypeScriptFile.ts";
import { getMappedSourceFiles } from "./getMappedSourceFiles.ts";
import { getTypeScriptBackend } from "./getTypeScriptBackend.ts";
import { getTypeScriptFileCacheImpacts } from "./getTypeScriptFileCacheImpacts.ts";
import { getTypeScriptLanguageReports } from "./getTypeScriptLanguageReports.ts";
import { isNativePanic } from "./isNativePanic.ts";
import { isNativeProcessFailure } from "./isNativeProcessFailure.ts";
import type { TypeScriptNodeVisitors } from "./nodes.ts";
import { orderTypeScriptFilePaths } from "./orderTypeScriptFilePaths.ts";
import type * as AST from "./types/ast.ts";
import type { TypeScriptFileServices } from "./types/services.ts";

const log = debugForFile(import.meta.filename);

interface GlobalLanguageState {
	packageVersion: string;
}

function adjustMappedRange(
	range: CharacterReportRange,
	kind: "change" | "report",
	spanMap: SpanMap | undefined,
): CharacterReportRange | null {
	// Rules that already report in authored coordinates (through
	// `@flint.fyi/content-mapper`'s `reportSourceCode`) encode `begin` as
	// `-1 - begin`, which unlike plain negation can represent offset 0.
	if (range.begin < 0) {
		return { begin: -1 - range.begin, end: range.end };
	}
	if (!spanMap) {
		return null;
	}
	const mapped = spanMap.virtualToOriginalSpan({
		end: range.end,
		pos: range.begin,
	});
	if (
		SpanMap.isNone(mapped.fidelity) ||
		// A change applies its replacement text unchanged, so it must land on
		// exactly the authored text it replaces.
		(kind === "change" && !SpanMap.isExact(mapped.fidelity))
	) {
		return null;
	}
	return { begin: mapped.range.pos, end: mapped.range.end };
}

const stateSymbol = Symbol.for("@flint.fyi/typescript-language/state");

const globalTyped = globalThis as typeof globalThis & {
	[stateSymbol]?: GlobalLanguageState;
};

assert(
	globalTyped[stateSymbol] == null,
	`Two different versions of ${packageJson.name} are imported: ${packageJson.version} and ${globalTyped[stateSymbol]?.packageVersion}`,
);

globalTyped[stateSymbol] = {
	packageVersion: packageJson.version,
};

export const typescriptLanguage: Language<
	TypeScriptNodeVisitors,
	TypeScriptFileServices
> = createLanguage({
	about: {
		name: "TypeScript",
	},
	createFileFactory: (host) => {
		let sessionState:
			| undefined
			| {
					activeFiles: number;
					openFiles: Set<string>;
					prepared: boolean;
					runsExternalCode: boolean;
					session: TypeScriptProjectSession;
			  };
		let disposed = false;
		let failed = false;
		const abandonSession = (
			currentSessionState: NonNullable<typeof sessionState>,
		): void => {
			try {
				currentSessionState.session[Symbol.dispose]();
			} catch (error) {
				log("Failed to dispose an abandoned session:", error);
			}
			if (sessionState === currentSessionState) {
				sessionState = undefined;
			}
		};
		// TypeScript's native process exiting takes every project it held with
		// it, but nothing about the next process: unlike a session that failed
		// while its process kept running, it can be replaced. So can one that
		// answered with a panic, as a new process starts from a clean state.
		const failSession = (
			currentSessionState: NonNullable<typeof sessionState>,
			error: unknown,
		): never => {
			if (!isNativeProcessFailure(error) && !isNativePanic(error)) {
				failed = true;
			}
			abandonSession(currentSessionState);
			throw error;
		};

		const getSessionState = (): NonNullable<typeof sessionState> => {
			const runExternalCode =
				!!getTypeScriptContentMapperRegistrations().length;
			// TypeScript only runs content mappers in a process started with
			// permission to, so a session from before the first mapper was
			// registered is replaced once no file is still using it.
			if (
				sessionState &&
				!sessionState.runsExternalCode &&
				!sessionState.activeFiles &&
				runExternalCode
			) {
				sessionState.session[Symbol.dispose]();
				sessionState = undefined;
			}
			sessionState ??= {
				activeFiles: 0,
				openFiles: new Set(),
				prepared: false,
				runsExternalCode: runExternalCode,
				session: createTypeScriptProjectSession(host, { runExternalCode }),
			};
			return sessionState;
		};

		function createFile(
			data: FileAboutData,
		): LanguageFileDefinition<TypeScriptNodeVisitors, TypeScriptFileServices> {
			// Files still active from the session can't move to a new process, so
			// retrying would only leave them failing later with a misleading error.
			const otherFilesActive = !!sessionState?.activeFiles;
			try {
				return createFileInSession(data);
			} catch (error) {
				if (!isNativeProcessFailure(error)) {
					throw error;
				}
				if (otherFilesActive) {
					throw createNativeProcessExitError(data.filePathAbsolute, error);
				}
				// The process may have exited because of an earlier file, so this
				// file gets one attempt in a new process before being blamed.
				log("Native process exited; retrying:", data.filePathAbsolute);
				try {
					return createFileInSession(data);
				} catch (retryError) {
					if (!isNativeProcessFailure(retryError)) {
						throw retryError;
					}
					throw createNativeProcessExitError(data.filePathAbsolute, retryError);
				}
			}
		}

		function createFileInSession(
			data: FileAboutData,
		): LanguageFileDefinition<TypeScriptNodeVisitors, TypeScriptFileServices> {
			if (disposed || failed) {
				throw new Error("TypeScript project session has been disposed.");
			}
			const fileExtension = path.extname(data.filePathAbsolute);
			const mapperRegistration = getTypeScriptContentMapperRegistrations().find(
				(registration) => registration.extensions.includes(fileExtension),
			);
			// A file no registered mapper claims is refused before the native
			// session is touched: opening it would only fail later with a project
			// lookup error, hiding which plugin the user is missing.
			if (
				!typeScriptCoreSupportedExtensions.has(fileExtension) &&
				!mapperRegistration
			) {
				throwUnknownLanguageExtension(data.filePathAbsolute);
			}
			const currentSessionState = getSessionState();

			log("Opening native file:", data.filePathAbsolute);
			// When prepareFiles has already batch-opened every file, the snapshot is
			// stable and this file is directly queryable, so the per-file update is
			// skipped — doing one update per file is quadratic in the file count.
			const openingFile = !currentSessionState.openFiles.has(
				data.filePathAbsolute,
			);
			if (openingFile || !currentSessionState.prepared) {
				const restartingOpenFiles =
					currentSessionState.openFiles.size &&
					currentSessionState.activeFiles === 0;
				if (restartingOpenFiles) {
					try {
						currentSessionState.session.update({
							closeFiles: [...currentSessionState.openFiles],
						});
					} catch (error) {
						return failSession(currentSessionState, error);
					}
				}
				if (openingFile) {
					currentSessionState.openFiles.add(data.filePathAbsolute);
				}
				// The session detects changes to every other file it is tracking by
				// comparing modification times, so only the file being opened needs to
				// be flagged as changed here.
				try {
					currentSessionState.session.update({
						changed: [data.filePathAbsolute],
						...(restartingOpenFiles
							? { openFiles: [...currentSessionState.openFiles] }
							: openingFile
								? { openFiles: [data.filePathAbsolute] }
								: {}),
					});
				} catch (error) {
					return failSession(currentSessionState, error);
				}
			}
			let fileDisposed = false;

			// The project and source file are resolved through native lookups, and
			// every access to a service getter (and each is invoked whenever the
			// services are spread into a visitor run) would otherwise repeat them.
			// They are stable while the snapshot is unchanged — which it is for the
			// whole visitor phase — so memoize them and invalidate on a new snapshot.
			let cachedSnapshot: Snapshot | undefined;
			let cachedProject: Project | undefined;
			let cachedSourceFile: AST.SourceFile | undefined;
			let cachedTypeChecker: Checker | undefined;
			const getProject = (): Project => {
				const snapshot = currentSessionState.session.getSnapshot();
				if (snapshot !== cachedSnapshot) {
					cachedSnapshot = snapshot;
					cachedProject = undefined;
					cachedSourceFile = undefined;
					cachedTypeChecker = undefined;
				}
				cachedProject ??= nullThrows(
					currentSessionState.session.getProjectForFile(data.filePathAbsolute),
					`Could not find project for file: ${data.filePathAbsolute}`,
				);
				return cachedProject;
			};
			const getSourceFile = (): AST.SourceFile => {
				const project = getProject();
				cachedSourceFile ??= nullThrows(
					project.program.getSourceFile(data.filePathAbsolute),
					`Could not retrieve source file for: ${data.filePathAbsolute}`,
				) as AST.SourceFile;
				return cachedSourceFile;
			};
			const services: TypeScriptFileServices = {
				get program() {
					return getProject().program;
				},
				get project() {
					return getProject();
				},
				get sourceFile() {
					return getSourceFile();
				},
				get spanMap() {
					return getSourceFile().spanMap;
				},
				get typeChecker() {
					const project = getProject();
					cachedTypeChecker ??= createCachedChecker(
						project.checker,
						getSourceFile(),
						currentSessionState.session.batch,
					);
					return cachedTypeChecker;
				},
			};
			const dispose = (): void => {
				if (fileDisposed) {
					return;
				}
				fileDisposed = true;
				currentSessionState.activeFiles -= 1;
				// Files linted again later may have changed by then, so each pass
				// has to be prepared again rather than trusting this one's snapshot.
				if (!currentSessionState.activeFiles) {
					currentSessionState.prepared = false;
				}
			};
			try {
				const sourceFile = getSourceFile();
				const mapped = mapperRegistration?.createFile?.({
					about: data,
					services,
					sourceFile,
					sourceText: data.sourceText,
				});
				if (mapped?.services) {
					Object.assign(services, mapped.services);
				}
				// Reports are adjusted through whichever source file is being visited,
				// as content-mapped files can have supplemental ones.
				let visitedSourceFile = sourceFile;
				currentSessionState.activeFiles += 1;
				return {
					...(mapperRegistration
						? {
								...(mapped?.directives && { directives: mapped.directives }),
								...(mapped?.reports && { reports: mapped.reports }),
							}
						: parseDirectivesFromTypeScriptFile(sourceFile)),
					about: data,
					...(mapperRegistration && {
						adjustReportRange: (
							range: CharacterReportRange,
							kind: "change" | "report",
						) => adjustMappedRange(range, kind, visitedSourceFile.spanMap),
					}),
					getFileCacheImpacts: (host) =>
						getTypeScriptFileCacheImpacts(data, services, host),
					getLanguageReports: (host) => [
						...getTypeScriptLanguageReports(data, services, host),
						...(mapped?.languageReports ?? []),
					],
					runFileVisitors(fileVisitors, withServices) {
						const visitors = createNodeVisitorsForFile(fileVisitors);
						if (!visitors) {
							return;
						}

						const [primary, ...supplementals] = getMappedSourceFiles(
							services.program,
							services.sourceFile,
						);
						visitors.visit(primary);

						for (const supplemental of supplementals) {
							visitedSourceFile = supplemental;
							try {
								withServices(
									{ sourceFile: supplemental, spanMap: supplemental.spanMap },
									() => {
										visitors.visit(supplemental);
									},
								);
							} finally {
								visitedSourceFile = sourceFile;
							}
						}
					},
					services,
					[Symbol.dispose]: dispose,
				};
			} catch (error) {
				// A failure to prepare this one file (for example, a content-mapped
				// file with no ancestor tsconfig) must not tear down the session that
				// every other file shares. The file stays open in the session, which
				// closes it with the others, and only this file fails.
				if (isNativeProcessFailure(error)) {
					abandonSession(currentSessionState);
				}
				throw error;
			}
		}

		function prepareFiles(filePathsAbsolute: readonly string[]): void {
			if (disposed || failed || !filePathsAbsolute.length) {
				return;
			}
			// As in createFile, the process may have failed because of an earlier
			// file, so the batch gets one attempt in a new process.
			if (prepareFilesInSession(filePathsAbsolute)) {
				return;
			}
			log("Native process failed while preparing files; retrying.");
			prepareFilesInSession(filePathsAbsolute);
		}

		/**
		 * @returns Whether the session is still usable after the attempt.
		 */
		function prepareFilesInSession(
			filePathsAbsolute: readonly string[],
		): boolean {
			const currentSessionState = getSessionState();
			const newFilePaths = filePathsAbsolute.filter(
				(filePath) => !currentSessionState.openFiles.has(filePath),
			);
			for (const filePath of newFilePaths) {
				currentSessionState.openFiles.add(filePath);
			}
			// Open every file in a single update so the whole lint pass builds the
			// program once, rather than rebuilding it per file (which is quadratic).
			// Files opened by an earlier pass are flagged too, as they are linted
			// again because they may have changed since.
			try {
				currentSessionState.session.update({
					changed: [...filePathsAbsolute],
					...(newFilePaths.length && {
						openFiles: [...currentSessionState.openFiles],
					}),
				});
				currentSessionState.prepared = true;
			} catch (error) {
				if (isNativeProcessFailure(error) || isNativePanic(error)) {
					abandonSession(currentSessionState);
					return false;
				}
				// Batch preparation failed (for example, a malformed tsconfig). Roll
				// back so createFile falls back to opening files one at a time, which
				// preserves per-file error isolation.
				for (const filePath of newFilePaths) {
					currentSessionState.openFiles.delete(filePath);
				}
				currentSessionState.prepared = false;
			}
			return true;
		}

		return {
			createFile,
			prepareFiles,
			[Symbol.dispose]: () => {
				if (disposed) {
					return;
				}
				disposed = true;
				sessionState?.session[Symbol.dispose]();
			},
		};
	},

	getCacheKey: () => getTypeScriptBackend().cacheKey,
	orderFilePaths: orderTypeScriptFilePaths,
});

const typeScriptCoreSupportedExtensions: ReadonlySet<string> = new Set([
	".cjs",
	".cts",
	".js",
	".json",
	".jsx",
	".mjs",
	".mts",
	".ts",
	".tsx",
]);

const fileExtToFlintPlugin: Record<string, string> = {
	".astro": "@flint.fyi/astro",
	".gjs": "@flint.fyi/ember",
	".gts": "@flint.fyi/ember",
	".mdx": "@flint.fyi/mdx",
	".svelte": "@flint.fyi/svelte",
	".vue": "@flint.fyi/vue",
};

export function throwUnknownLanguageExtension(filename: string): never {
	const pluginName = fileExtToFlintPlugin[path.extname(filename)];
	const message = pluginName
		? `Did you install & import ${pluginName}?`
		: "Unknown extension.";
	throw new Error(`Cannot process ${filename}. ${message}`);
}

function createNativeProcessExitError(
	filePathAbsolute: string,
	cause: unknown,
): Error {
	return new Error(
		`TypeScript's native process exited while opening ${filePathAbsolute}.`,
		{ cause },
	);
}
