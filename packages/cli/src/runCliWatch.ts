import path from "node:path";

import debounce from "debounce";
import { debugForFile } from "debug-for-file";

import {
	applyChangesToFiles,
	createRelayFileSystemWatcher,
	getCacheFilePath,
	isIgnoredRelativePath,
	LintSession,
	lintSessionWithCache,
	maximumFixIterations,
	nodeModulesCache,
	vcsDirectories,
	withFileSystemWatcher,
	writeToCache,
	type LinterHost,
	type LintResults,
	type LintResultsWithChanges,
	type ProcessedConfigDefinition,
} from "@flint.fyi/core";
import { addFlintAssertionContext, pathKey } from "@flint.fyi/utils";

import { loadConfigDefinition } from "./loadConfigDefinition.ts";
import type { OptionsValues } from "./options.ts";
import { renderCliResults } from "./renderCliResults.ts";
import type { Renderer } from "./renderers/types.ts";

const log = debugForFile(import.meta.url);

export async function runCliWatch(
	host: LinterHost,
	configFileName: string,
	getRenderer: () => Renderer,
	values: OptionsValues,
	args: string[],
): Promise<void> {
	const cwd = host.getCurrentDirectory();
	const isCaseSensitiveFS = host.isCaseSensitiveFS();
	const lintOptions = {
		skipLanguageReports: values["skip-language-reports"] ?? false,
	};

	const ignoredPaths = [nodeModulesCache, ...vcsDirectories];
	const sessionWatcher = createRelayFileSystemWatcher(host, {
		directoryPath: cwd,
		ignoredPaths,
	});
	const sessionHost = withFileSystemWatcher(host, sessionWatcher);

	return new Promise<void>((resolve) => {
		let configDefinition: ProcessedConfigDefinition | undefined;
		let currentRenderer: Renderer | undefined;
		let currentTask: Promise<unknown> = Promise.resolve();
		let importVersion = 0;
		let lastRunCompleted = false;
		let lintSession: LintSession | undefined;
		let quitting = false;

		const knownUnrelatedFilePaths = new Set<string>();
		const pendingChanges = new Map<string, string>();

		function finish() {
			if (quitting) {
				return;
			}

			quitting = true;
			processPendingChanges.clear();
			pendingChanges.clear();
			watcher[Symbol.dispose]();

			currentTask = currentTask.finally(() => {
				currentRenderer?.dispose?.();
				lintSession?.[Symbol.dispose]();
				resolve();
			});
		}

		function createRenderer() {
			currentRenderer?.dispose?.();

			const renderer = getRenderer();
			currentRenderer = renderer;
			renderer.onQuit?.(finish);
			return renderer;
		}

		function queueTask<Result>(task: () => Promise<Result>) {
			currentTask = currentTask.then(task, task).catch((error: unknown) => {
				currentRenderer?.dispose?.();
				currentRenderer = undefined;
				console.error(addFlintAssertionContext(error, args));
			});
		}

		function getCacheLocation({ cacheLocation }: ProcessedConfigDefinition) {
			return values["cache-location"] || cacheLocation;
		}

		async function rebuildSession() {
			currentRenderer?.dispose?.();
			currentRenderer = undefined;
			lintSession?.[Symbol.dispose]();
			lintSession = undefined;
			knownUnrelatedFilePaths.clear();

			configDefinition = await loadConfigDefinition(
				host,
				configFileName,
				importVersion++,
			);
			if (configDefinition === undefined) {
				return;
			}

			// Otherwise, a run that fails after writing its cache would start another.
			knownUnrelatedFilePaths.add(
				pathKey(
					path.resolve(
						cwd,
						getCacheFilePath(getCacheLocation(configDefinition)),
					),
					isCaseSensitiveFS,
				),
			);

			lintSession = await LintSession.create(configDefinition, sessionHost);
		}

		function createLintResults(
			session: LintSession,
			changed: Set<string>,
		): LintResultsWithChanges {
			return {
				allFilePaths: session.allFilePaths,
				allFileResults: new Map(session.storedResults),
				cached: undefined,
				changed,
				languagesCacheKey: session.languagesCacheKey,
				ruleCount: session.ruleCount,
			};
		}

		async function applyFixes(
			session: LintSession,
			initialResults: LintResults["allFileResults"],
		) {
			const changed = new Set<string>();
			const formatFilePaths = new Set<string>();

			async function runIteration(
				filesResults: LintResults["allFileResults"],
				iteration: number,
			): Promise<void> {
				for (const filePath of filesResults.keys()) {
					formatFilePaths.add(filePath);
				}

				if (!values.fix || iteration >= maximumFixIterations) {
					return;
				}

				const fixedFilePaths = await applyChangesToFiles(
					host,
					filesResults,
					new Set(values["fix-suggestions"]),
				);
				if (!fixedFilePaths.length) {
					return;
				}

				for (const filePath of fixedFilePaths) {
					changed.add(filePath);
					formatFilePaths.add(filePath);
				}

				await runIteration(
					await session.lintChangedFiles(new Set(fixedFilePaths), lintOptions),
					iteration + 1,
				);
			}

			await runIteration(initialResults, 0);

			return { changed, formatFilePaths };
		}

		async function run({
			filePaths,
			rebuild,
		}: {
			filePaths?: Set<string>;
			rebuild: boolean;
		}) {
			if (quitting) {
				return;
			}

			if (rebuild || lintSession == null) {
				await rebuildSession();
			}
			if (lintSession == null || configDefinition == null) {
				return;
			}

			const renderer = createRenderer();
			renderer.announce();

			const ignoreCache =
				!lastRunCompleted && (values["cache-ignore"] ?? false);
			lastRunCompleted = false;

			const startTime = performance.now();
			const cacheLocation = getCacheLocation(configDefinition);
			const { changed, formatFilePaths } = await applyFixes(
				lintSession,
				filePaths
					? await lintSession.lintChangedFiles(filePaths, lintOptions)
					: (
							await lintSessionWithCache(lintSession, configFileName, host, {
								cacheLocation,
								ignoreCache,
								...lintOptions,
							})
						).allFileResults,
			);
			const lintResults = createLintResults(lintSession, changed);

			await writeToCache(host, configFileName, lintResults, cacheLocation);
			lastRunCompleted = true;

			if (currentRenderer !== renderer) {
				return lintSession;
			}

			await renderCliResults(host, lintResults, renderer, values, {
				formatFilePaths,
				ignoreCache,
				startTime,
			});

			return lintSession;
		}

		async function processChanges(changedFilePaths: string[]) {
			if (
				changedFilePaths.some((filePath) =>
					isStructuralFile(filePath, configFileName, cwd),
				)
			) {
				log("Rebuilding watch session after a structural file change.");
				await run({ rebuild: true });
				return;
			}

			if (lintSession == null) {
				await run({ rebuild: true });
				return;
			}

			const filePaths = new Set<string>();
			let filesetChanged = false;

			for (const changedFilePath of changedFilePaths) {
				if (lintSession.hasFilePath(changedFilePath)) {
					if (host.fileTypeSync(changedFilePath) !== "file") {
						filesetChanged = true;
						break;
					}
					filePaths.add(changedFilePath);
				} else if (lintSession.hasDependents(changedFilePath)) {
					if (host.fileTypeSync(changedFilePath) == null) {
						filesetChanged = true;
						break;
					}
					filePaths.add(changedFilePath);
				} else if (
					!knownUnrelatedFilePaths.has(
						pathKey(changedFilePath, isCaseSensitiveFS),
					) &&
					!containsOnlyIgnoredPaths(host, changedFilePath, cwd, ignoredPaths)
				) {
					filesetChanged = true;
					break;
				}
			}

			if (filesetChanged) {
				log("Rebuilding watch session after a possible fileset change.");
				const rebuiltSession = await run({ rebuild: true });

				if (rebuiltSession != null) {
					for (const filePath of changedFilePaths) {
						if (
							!rebuiltSession.hasFilePath(filePath) &&
							!rebuiltSession.hasDependents(filePath)
						) {
							knownUnrelatedFilePaths.add(pathKey(filePath, isCaseSensitiveFS));
						}
					}
				}
				return;
			}

			if (!filePaths.size) {
				log(
					"Skipping watch run for unrelated file changes: %o",
					changedFilePaths,
				);
				return;
			}

			// A failed run may not have linted every file, so the next one has to
			// start over rather than only report on the files that just changed.
			if (!lastRunCompleted) {
				log("Rebuilding watch session after a failed run.");
				await run({ rebuild: true });
				return;
			}

			log("Re-linting after file changes: %o", changedFilePaths);
			await run({ filePaths, rebuild: false });
		}

		const processPendingChanges = debounce(() => {
			const changes = Array.from(pendingChanges.values());
			pendingChanges.clear();
			queueTask(() => processChanges(changes));
		}, 100);

		log("Watching cwd:", cwd);
		const watcher = host.watchDirectorySync(
			cwd,
			(filePath) => {
				sessionWatcher.notifyChange(filePath);
				const normalizedPath = pathKey(filePath, isCaseSensitiveFS);
				pendingChanges.set(normalizedPath, filePath);
				processPendingChanges();
			},
			{ ignoredPaths, recursive: true },
		);

		log("Running initial watch lint.");
		queueTask(() => run({ rebuild: true }));
	});
}

function isStructuralFile(
	filePath: string,
	configFileName: string,
	cwd: string,
) {
	const baseName = path.basename(filePath);

	return (
		filePath === path.resolve(cwd, configFileName) ||
		baseName === "package.json" ||
		/^tsconfig(?:\..+)?\.json$/u.test(baseName)
	);
}

// A directory such as node_modules created by the cache write holds nothing the session can see.
// Changes to files placed inside it later are reported on their own.
function containsOnlyIgnoredPaths(
	host: LinterHost,
	filePath: string,
	cwd: string,
	ignoredPaths: string[],
): boolean {
	return (
		host.fileTypeSync(filePath) === "directory" &&
		host
			.readDirectorySync(filePath)
			.every((entry) =>
				isIgnoredRelativePath(
					`${filePath}/${entry.name}`.slice(cwd.length),
					ignoredPaths,
				),
			)
	);
}
