import { CachedFactory } from "cached-factory";
import { debugForFile } from "debug-for-file";
import { resolve } from "pathe";

import { pathKey, type PromiseOrSync } from "@flint.fyi/utils";

import { collectTransitiveDependents } from "../cache/collectTransitiveDependents.ts";
import type { ValidatedCacheCheckpoint } from "../cache/readFromCache.ts";
import { applyChangesToFiles } from "../changing/applyChangesToFiles.ts";
import type { FileCacheStorage } from "../types/cache.ts";
import type { ProcessedConfigDefinition } from "../types/configs.ts";
import type { LinterHost } from "../types/host.ts";
import type { LanguageBase, LanguageFileFactory } from "../types/languages.ts";
import type { LintResults } from "../types/linting.ts";
import type { AnyRule } from "../types/rules.ts";
import { collectFilePathGroups } from "./collectFilePathGroups.ts";
import { collectLanguageFilesByFilePath } from "./collectLanguageFilesByFilePath.ts";
import { collectRulesOptionsByFile } from "./collectRulesOptionsByFile.ts";
import { computeUseDefinitions } from "./computeUseDefinitions.ts";
import {
	collectLanguageFileResults,
	finalizeFileResults,
	type FinalizedFileResults,
	type LanguageFileResults,
} from "./finalizeFileResults.ts";
import { runRules } from "./runRules.ts";
import type { LanguageAndFile } from "./types.ts";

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
	readonly #cwd: string;
	readonly #dependents = new Map<string, Set<string>>();
	readonly #filePathsByKey = new Map<string, string>();
	readonly #globalDependencies = new Set<string>();

	/**
	 * Keys of the config file and package.json, which every file depends on.
	 */
	readonly #globalDependencyKeys: Set<string>;
	readonly #host: LinterHost;
	readonly #keys = new CachedFactory((filePath: string) =>
		pathKey(resolve(this.#cwd, filePath), this.#caseSensitiveFS),
	);
	readonly #languageFileFactories: CachedFactory<
		LanguageBase,
		LanguageFileFactory
	>;
	readonly #rulesOptionsByFile: Map<AnyRule, Map<string, object>>;

	private constructor(
		allFilePaths: Set<string>,
		configFilePath: string,
		rulesOptionsByFile: Map<AnyRule, Map<string, object>>,
		host: LinterHost,
	) {
		this.allFilePaths = allFilePaths;
		this.#caseSensitiveFS = host.isCaseSensitiveFS();
		this.#cwd = host.getCurrentDirectory();
		this.#host = host;
		this.#rulesOptionsByFile = rulesOptionsByFile;
		this.#languageFileFactories = new CachedFactory((language: LanguageBase) =>
			language.createFileFactory(host),
		);
		this.#globalDependencyKeys = new Set(
			[configFilePath, "package.json"].map((filePath) => this.#key(filePath)),
		);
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
		const changedPaths = Array.from(filePaths);
		const affected = this.#getAffectedFilePaths(changedPaths);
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
		const timestamp = Date.now();
		const filePathsToLint = this.#resolveFilePaths(filePaths);
		if (!filePathsToLint.size) {
			return new Map();
		}

		const languageResultsByFilePath = new Map<string, LanguageFileResults>();
		const reportsByFilePath = await runRules(
			this.#createLanguageFileGroups(
				filePathsToLint,
				languageResultsByFilePath,
				options,
			),
			this.#rulesOptionsByFile,
			this.#host,
		);
		const filesResults = new Map<string, FinalizedFileResults>();

		for (const [filePath, languageResults] of languageResultsByFilePath) {
			const fileResults = finalizeFileResults(
				languageResults,
				reportsByFilePath.get(filePath),
				timestamp,
			);

			filesResults.set(filePath, fileResults);
			this.#storeResults(filePath, fileResults);
		}

		return filesResults;
	}

	[Symbol.dispose](): void {
		for (const [, fileFactory] of this.#languageFileFactories.entries()) {
			fileFactory[Symbol.dispose]?.();
		}
	}

	/**
	 * Creates one group of files at a time, such as a TypeScript project's.
	 * Once a group has been linted, collects its language results and disposes its files,
	 * so that only one group's files are in memory.
	 */
	*#createLanguageFileGroups(
		filePaths: ReadonlySet<string>,
		languageResultsByFilePath: Map<string, LanguageFileResults>,
		options: LintSessionLintOptions | undefined,
	): Generator<ReadonlyMap<string, LanguageAndFile[]>, void> {
		for (const filePathGroup of collectFilePathGroups(
			this.#rulesOptionsByFile,
			this.#host,
			filePaths,
		)) {
			using files = new DisposableStack();
			const languageFilesByFilePath = collectLanguageFilesByFilePath(
				filePathGroup,
				this.#host,
				this.#languageFileFactories,
				files,
			);

			yield languageFilesByFilePath;

			for (const [filePath, languageAndFiles] of languageFilesByFilePath) {
				languageResultsByFilePath.set(
					filePath,
					collectLanguageFileResults(
						filePath,
						languageAndFiles,
						this.#host,
						options?.skipLanguageReports,
					),
				);
			}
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
				isGlobalDependency: result.isGlobalDependency ?? false,
				languageReports: result.languageReports ?? [],
				reports: result.reports ?? [],
				timestamp: result.timestamp,
			});
			this.#cached.set(filePath, result);
		}
	}

	#storeResults(filePath: string, result: FinalizedFileResults): void {
		const previous = this.storedResults.get(filePath);
		for (const dependency of previous?.dependencies ?? []) {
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
		for (const dependency of result.dependencies) {
			let dependents = this.#dependents.get(dependency);
			if (!dependents) {
				dependents = new Set();
				this.#dependents.set(dependency, dependents);
			}
			dependents.add(filePath);
		}
	}
}
