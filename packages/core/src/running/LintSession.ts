import { CachedFactory } from "cached-factory";
import { debugForFile } from "debug-for-file";
import { resolve } from "pathe";

import { nullThrows, pathKey, type PromiseOrSync } from "@flint.fyi/utils";

import { collectTransitiveDependents } from "../cache/collectTransitiveDependents.ts";
import {
	getCacheConfigFilePaths,
	getInstallMarkerPaths,
	type ValidatedCacheCheckpoint,
} from "../cache/readFromCache.ts";
import { applyChangesToFiles } from "../changing/applyChangesToFiles.ts";
import type { FileCacheStorage } from "../types/cache.ts";
import type { ProcessedConfigDefinition } from "../types/configs.ts";
import type { LinterHost } from "../types/host.ts";
import type { LanguageBase, LanguageFileFactory } from "../types/languages.ts";
import type { LintResults } from "../types/linting.ts";
import type { AnyRule } from "../types/rules.ts";
import { hashText } from "../utils/hashText.ts";
import { collectLanguageFilesByFilePath } from "./collectLanguageFilesByFilePath.ts";
import { collectRulesOptionsByFile } from "./collectRulesOptionsByFile.ts";
import { computeUseDefinitions } from "./computeUseDefinitions.ts";
import {
	finalizeFileResults,
	type FinalizedFileResults,
} from "./finalizeFileResults.ts";
import { runRules } from "./runRules.ts";

const log = debugForFile(import.meta.url);

export const maximumFixIterations = 10;

export interface LintSessionChangedLintOptions extends LintSessionLintOptions {
	onResults?: (
		results: Map<string, FinalizedFileResults>,
	) => PromiseOrSync<void>;
}

export interface LintSessionFixOptions extends LintSessionLintOptions {
	requestedSuggestions: Set<string>;
}

export interface LintSessionFixResults {
	/**
	 * Files written by fixes.
	 */
	changed: Set<string>;

	/**
	 * Files linted initially or re-linted after fixes.
	 */
	lintedFilePaths: Set<string>;
}

/**
 * The public members of a lint session, such as a {@link HostLintSession}.
 */
export interface LintSession extends Disposable {
	readonly allFilePaths: Set<string>;
	fixFiles(
		initialResults: Map<string, FinalizedFileResults>,
		options: LintSessionFixOptions,
	): Promise<LintSessionFixResults>;
	getResults(): LintResults;
	hasDependents(filePath: string): boolean;
	hasFilePath(filePath: string): boolean;
	lint(options?: LintSessionLintAllOptions): Promise<LintResults>;
	lintChangedFiles(
		filePaths: Iterable<string>,
		options?: LintSessionChangedLintOptions,
	): Promise<Map<string, FinalizedFileResults>>;
	lintFiles(
		filePaths: Iterable<string>,
		options?: LintSessionLintOptions,
	): Promise<Map<string, FinalizedFileResults>>;
	readonly ruleCount: number;
	readonly storedResults: Map<string, FinalizedFileResults>;
}

export interface LintSessionLintAllOptions extends LintSessionLintOptions {
	/**
	 * Cache checkpoint to restore, such as one from `readFromCache`.
	 */
	checkpoint?: undefined | ValidatedCacheCheckpoint;
}

export interface LintSessionLintOptions {
	skipLanguageReports?: boolean;
}

export class HostLintSession implements LintSession {
	readonly allFilePaths: Set<string>;
	readonly storedResults: Map<string, FinalizedFileResults> = new Map<
		string,
		FinalizedFileResults
	>();

	get ruleCount(): number {
		return this.#rulesOptionsByFile.size;
	}

	#cached: Map<string, FileCacheStorage> | undefined;
	readonly #caseSensitiveFS: boolean;
	readonly #configFilePath: string;
	readonly #cwd: string;
	readonly #dependents = new Map<string, Set<string>>();
	readonly #filePathsByKey = new Map<string, string>();
	readonly #globalDependencies = new Set<string>();

	/**
	 * Keys of the config file, which every file depends on.
	 */
	readonly #globalDependencyKeys: Set<string>;

	/**
	 * Content hashes the last {@link LintSession.lint} call took before linting, by path.
	 */
	#hashesBeforeLint = new Map<string, string>();

	/**
	 * Content hashes of the text the session first read from each dependency that isn't a linted file, by path.
	 */
	readonly #hashesRead = new Map<string, string>();
	readonly #host: LinterHost;
	readonly #keys = new CachedFactory((filePath: string) =>
		pathKey(resolve(this.#cwd, filePath), this.#caseSensitiveFS),
	);
	readonly #languageFileFactories: CachedFactory<
		LanguageBase,
		LanguageFileFactory
	>;
	readonly #pendingFilePaths = new Set<string>();
	readonly #rulesOptionsByFile: Map<AnyRule, Map<string, object>>;

	/**
	 * Text the session first read from each path that isn't a linted file, by path key.
	 */
	readonly #textsRead = new Map<string, string>();

	private constructor(
		allFilePaths: Set<string>,
		configFilePath: string,
		rulesOptionsByFile: Map<AnyRule, Map<string, object>>,
		host: LinterHost,
	) {
		this.allFilePaths = allFilePaths;
		this.#caseSensitiveFS = host.isCaseSensitiveFS();
		this.#configFilePath = configFilePath;
		this.#cwd = host.getCurrentDirectory();
		const recordTextRead = (filePath: string, text: string | undefined) => {
			const key = this.#key(filePath);
			if (
				text !== undefined &&
				!this.#filePathsByKey.has(key) &&
				!this.#textsRead.has(key)
			) {
				this.#textsRead.set(key, text);
			}
			return text;
		};
		this.#host = {
			...host,
			async readFile(filePathAbsolute) {
				return recordTextRead(
					filePathAbsolute,
					await host.readFile(filePathAbsolute),
				);
			},
			readFileSync(filePathAbsolute) {
				return recordTextRead(
					filePathAbsolute,
					host.readFileSync(filePathAbsolute),
				);
			},
		};
		this.#rulesOptionsByFile = rulesOptionsByFile;
		this.#languageFileFactories = new CachedFactory((language: LanguageBase) =>
			language.createFileFactory(this.#host),
		);
		this.#globalDependencyKeys = new Set([this.#key(configFilePath)]);
		for (const filePath of allFilePaths) {
			this.#filePathsByKey.set(this.#key(filePath), filePath);
		}
	}

	static async create(
		configDefinition: ProcessedConfigDefinition,
		host: LinterHost,
	): Promise<LintSession> {
		const { allFilePaths, useDefinitions } = await computeUseDefinitions(
			host,
			configDefinition,
		);

		return new HostLintSession(
			allFilePaths,
			configDefinition.filePath,
			collectRulesOptionsByFile(useDefinitions),
			host,
		);
	}

	/**
	 * Applies fixes from results and re-lints the changed files,
	 * for up to {@link maximumFixIterations} fixing rounds.
	 * The re-lint after the last round verifies the stored results.
	 */
	async fixFiles(
		initialResults: Map<string, FinalizedFileResults>,
		{ requestedSuggestions, ...lintOptions }: LintSessionFixOptions,
	): Promise<LintSessionFixResults> {
		const changed = new Set<string>();
		const lintedFilePaths = new Set(initialResults.keys());
		let results = initialResults;

		for (let iteration = 1; iteration <= maximumFixIterations; iteration += 1) {
			log(
				"Starting fix iteration %d of maximum %d",
				iteration,
				maximumFixIterations,
			);

			const fixedFilePaths = await applyChangesToFiles(
				this.#host,
				results,
				requestedSuggestions,
			);
			if (!fixedFilePaths.length) {
				log("No file changes found, stopping.");
				break;
			}

			log("Applied changes to %d files.", fixedFilePaths.length);

			for (const filePath of fixedFilePaths) {
				changed.add(filePath);
			}

			results = await this.lintChangedFiles(fixedFilePaths, lintOptions);

			for (const filePath of results.keys()) {
				lintedFilePaths.add(filePath);
			}
		}

		return { changed, lintedFilePaths };
	}

	getResults(): LintResults {
		return {
			allFilePaths: new Set(this.allFilePaths),
			allFileResults: new Map(this.storedResults),
			cached: this.#cached && new Map(this.#cached),
			// Hashes from before linting take precedence, so a file changed during linting differs from its stored hash.
			hashes: new Map([...this.#hashesRead, ...this.#hashesBeforeLint]),
			ruleCount: this.ruleCount,
		};
	}

	hasDependents(filePath: string): boolean {
		return this.#dependents.has(this.#key(filePath));
	}

	hasFilePath(filePath: string): boolean {
		return this.#filePathsByKey.has(this.#key(filePath));
	}

	/**
	 * Lints every file.
	 * With a checkpoint, restores its results and lints only the files it reports as changed.
	 */
	async lint({
		checkpoint,
		...options
	}: LintSessionLintAllOptions = {}): Promise<LintResults> {
		this.#hashesBeforeLint =
			checkpoint?.hashes ??
			(await this.#host.hashFiles([
				...getCacheConfigFilePaths(this.#configFilePath),
				...getInstallMarkerPaths(this.#host),
			]));
		if (checkpoint) {
			this.#restoreCachedResults(checkpoint.files);
			await this.lintChangedFiles(checkpoint.changedFilePaths, options);
		} else {
			await this.lintFiles(this.allFilePaths, options);
		}

		return this.getResults();
	}

	async lintChangedFiles(
		filePaths: Iterable<string>,
		options?: LintSessionChangedLintOptions,
	): Promise<Map<string, FinalizedFileResults>> {
		const changedPaths = [...filePaths, ...this.#pendingFilePaths];
		const affected = this.#getAffectedFilePaths(changedPaths);
		for (const filePath of affected) {
			this.#pendingFilePaths.add(filePath);
		}
		const allResults = new Map<string, FinalizedFileResults>();
		const attempted = new Set<string>();

		const lintPass = async (passFilePaths: Set<string>): Promise<void> => {
			for (const filePath of passFilePaths) {
				attempted.add(filePath);
			}
			const results = await this.lintFiles(passFilePaths, options);
			for (const [filePath, fileResults] of results) {
				allResults.set(filePath, fileResults);
			}

			await options?.onResults?.(results);
		};

		await lintPass(this.#resolveFilePaths(changedPaths));
		while (true) {
			const remaining = affected
				.union(
					this.#getAffectedFilePaths([...changedPaths, ...allResults.keys()]),
				)
				.difference(attempted);
			if (!remaining.size) {
				break;
			}
			// Each pass can reveal additional global dependencies.
			await lintPass(remaining);
		}

		return allResults;
	}

	async lintFiles(
		filePaths: Iterable<string>,
		options?: LintSessionLintOptions,
	): Promise<Map<string, FinalizedFileResults>> {
		const filePathsToLint = this.#resolveFilePaths(filePaths);
		if (!filePathsToLint.size) {
			return new Map();
		}
		for (const filePath of filePathsToLint) {
			this.#pendingFilePaths.add(filePath);
		}

		const languageFilesByFilePath = collectLanguageFilesByFilePath(
			this.#rulesOptionsByFile,
			this.#host,
			filePathsToLint,
			this.#languageFileFactories,
		);

		using files = new DisposableStack();

		for (const languageAndFiles of languageFilesByFilePath.values()) {
			for (const { file } of languageAndFiles) {
				files.use(file);
			}
		}

		const { dependenciesByFilePath, reportsByFilePath } = await runRules(
			languageFilesByFilePath,
			this.#rulesOptionsByFile,
			this.#host,
		);
		const hashes = new Map(
			await Promise.all(
				Array.from(
					languageFilesByFilePath,
					async ([filePath, languageAndFiles]) =>
						[
							filePath,
							await hashText(
								nullThrows(languageAndFiles[0], "Language file exists").file
									.about.sourceText,
							),
						] as const,
				),
			),
		);
		const filesResults = new Map<string, FinalizedFileResults>();

		for (const [filePath, languageAndFiles] of languageFilesByFilePath) {
			const fileResults = {
				...finalizeFileResults(
					filePath,
					languageAndFiles,
					reportsByFilePath.get(filePath),
					dependenciesByFilePath.get(filePath),
					this.#host,
					options?.skipLanguageReports,
				),
				hash: nullThrows(hashes.get(filePath), "File hash exists"),
			};

			filesResults.set(filePath, fileResults);
			this.#storeResults(filePath, fileResults);
		}
		for (const filePath of filePathsToLint) {
			this.#pendingFilePaths.delete(filePath);
		}

		await this.#hashTextsRead(filesResults.values());

		return filesResults;
	}

	[Symbol.dispose](): void {
		for (const [, fileFactory] of this.#languageFileFactories.entries()) {
			fileFactory[Symbol.dispose]?.();
		}
	}

	#getAffectedFilePaths(filePaths: Iterable<string>): Set<string> {
		const changed = Array.from(filePaths);
		if (
			changed.some((filePath) => {
				const key = this.#key(filePath);
				return (
					this.#globalDependencyKeys.has(key) ||
					this.#globalDependencies.has(key)
				);
			})
		) {
			return this.#resolveFilePaths(this.storedResults.keys());
		}
		const affected = this.#resolveFilePaths(changed).union(
			collectTransitiveDependents(
				changed.map((filePath) => this.#key(filePath)),
				(key) => this.#dependents.get(key),
				(filePath) => this.#key(filePath),
			),
		);
		if (
			affected
				.values()
				.some((filePath) => this.#globalDependencies.has(this.#key(filePath)))
		) {
			return this.#resolveFilePaths(this.storedResults.keys());
		}
		return affected;
	}

	/**
	 * Hashes the text the session first read from the results' dependencies,
	 * for dependencies it read that aren't linted files.
	 */
	async #hashTextsRead(
		filesResults: Iterable<FinalizedFileResults>,
	): Promise<void> {
		const dependencies = new Set<string>();
		for (const fileResults of filesResults) {
			for (const dependency of fileResults.dependencies) {
				dependencies.add(dependency);
			}
		}
		await Promise.all(
			Array.from(dependencies, async (dependency) => {
				const text = this.#textsRead.get(this.#key(dependency));
				if (text !== undefined && !this.#hashesRead.has(dependency)) {
					this.#hashesRead.set(dependency, await hashText(text));
				}
			}),
		);
	}

	#key(filePath: string): string {
		return this.#keys.get(filePath);
	}

	#resolveFilePaths(filePaths: Iterable<string>): Set<string> {
		const resolved = new Set<string>();
		for (const filePath of filePaths) {
			const recognized = this.#filePathsByKey.get(this.#key(filePath));
			if (recognized !== undefined) {
				resolved.add(recognized);
			}
		}
		return resolved;
	}

	#restoreCachedResults(cached: Map<string, FileCacheStorage>): void {
		this.#cached = new Map();
		for (const [filePath, result] of cached) {
			if (result.isGlobalDependency) {
				this.#globalDependencies.add(this.#key(filePath));
			}
			if (!this.hasFilePath(filePath)) {
				this.#cached.set(filePath, result);
				continue;
			}
			this.#storeResults(filePath, {
				dependencies: new Set(
					result.dependencies?.map((dependency) => this.#key(dependency)),
				),
				hash: result.hash,
				isGlobalDependency: result.isGlobalDependency ?? false,
				languageReports: result.languageReports ?? [],
				missingDependencies: new Set(
					result.missingDependencies?.map((dependency) =>
						this.#key(dependency),
					),
				),
				reports: result.reports ?? [],
			});
			this.#cached.set(filePath, result);
		}
	}

	#storeResults(filePath: string, result: FinalizedFileResults): void {
		const previous = this.storedResults.get(filePath);
		for (const dependency of [
			...(previous?.dependencies ?? []),
			...(previous?.missingDependencies ?? []),
		]) {
			const dependents = this.#dependents.get(dependency);
			if (dependents?.delete(filePath) && !dependents.size) {
				this.#dependents.delete(dependency);
			}
		}
		this.storedResults.set(filePath, result);
		this.#cached?.delete(filePath);
		if (result.isGlobalDependency) {
			this.#globalDependencies.add(this.#key(filePath));
		} else {
			this.#globalDependencies.delete(this.#key(filePath));
		}
		for (const dependency of [
			...result.dependencies,
			...result.missingDependencies,
		]) {
			let dependents = this.#dependents.get(dependency);
			if (!dependents) {
				dependents = new Set();
				this.#dependents.set(dependency, dependents);
			}
			dependents.add(filePath);
		}
	}
}
