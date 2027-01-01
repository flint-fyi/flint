import { CachedFactory } from "cached-factory";
import { debugForFile } from "debug-for-file";
import { isAbsolute, resolve } from "pathe";

import { pathKey, type PromiseOrSync } from "@flint.fyi/utils";

import { collectTransitiveDependents } from "../cache/collectTransitiveDependents.ts";
import { applyChangesToFiles } from "../changing/applyChangesToFiles.ts";
import type { FileCacheStorage } from "../types/cache.ts";
import type { ProcessedConfigDefinition } from "../types/configs.ts";
import type { LinterHost } from "../types/host.ts";
import type { LanguageBase, LanguageFileFactory } from "../types/languages.ts";
import type { AnyRule } from "../types/rules.ts";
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

export interface LintSessionLintOptions {
	skipLanguageReports?: boolean;
}

export class LintSession implements Disposable {
	readonly allFilePaths: Set<string>;
	readonly storedResults: Map<string, FinalizedFileResults> = new Map<
		string,
		FinalizedFileResults
	>();

	get ruleCount(): number {
		return this.#rulesOptionsByFile.size;
	}

	readonly #caseSensitiveFS: boolean;

	/**
	 * Reverse index: dependency key -> file paths that depend on it.
	 * Maintained as results are stored so collecting files to lint avoids
	 * rescanning every stored result on each call.
	 */
	readonly #dependentsByDependencyKey = new Map<string, Set<string>>();
	readonly #filePathByKey = new Map<string, string>();

	/**
	 * Keys of the config file and package.json, which every file depends on.
	 */
	readonly #globalDependencyKeys: Set<string>;
	readonly #host: LinterHost;
	readonly #languageFileFactories: CachedFactory<
		LanguageBase,
		LanguageFileFactory
	>;
	readonly #pendingFilePaths = new Set<string>();
	readonly #rulesOptionsByFile: Map<AnyRule, Map<string, object>>;

	private constructor(
		allFilePaths: Set<string>,
		configFilePath: string,
		rulesOptionsByFile: Map<AnyRule, Map<string, object>>,
		host: LinterHost,
	) {
		this.allFilePaths = allFilePaths;
		this.#caseSensitiveFS = host.isCaseSensitiveFS();
		this.#host = host;
		this.#rulesOptionsByFile = rulesOptionsByFile;
		this.#languageFileFactories = new CachedFactory((language: LanguageBase) =>
			language.createFileFactory(host),
		);
		this.#globalDependencyKeys = new Set(
			[configFilePath, "package.json"].map((filePath) =>
				this.#toPathKey(filePath),
			),
		);

		for (const filePath of allFilePaths) {
			this.#filePathByKey.set(this.#toPathKey(filePath), filePath);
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

		return new LintSession(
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

	hasDependents(filePath: string): boolean {
		return this.#dependentsByDependencyKey.has(this.#toPathKey(filePath));
	}

	hasFilePath(filePath: string): boolean {
		return this.#filePathByKey.has(this.#toPathKey(filePath));
	}

	async lintChangedFiles(
		filePaths: Iterable<string>,
		options?: LintSessionChangedLintOptions,
	): Promise<Map<string, FinalizedFileResults>> {
		const changedPaths = [...filePaths, ...this.#pendingFilePaths];
		const changedKeys = new Set(
			changedPaths.map((filePath) => this.#toPathKey(filePath)),
		);
		const changedFilePaths = this.#resolveFilePaths(changedPaths);
		const dependentFilePaths = collectTransitiveDependents(
			changedKeys,
			(dependencyKey) => this.#dependentsByDependencyKey.get(dependencyKey),
			(filePath) => this.#toPathKey(filePath),
		);
		for (const filePath of dependentFilePaths) {
			this.#pendingFilePaths.add(filePath);
		}
		const allResults = new Map<string, FinalizedFileResults>();
		let changedGlobalDependency =
			!changedKeys.isDisjointFrom(this.#globalDependencyKeys) ||
			Array.from(changedFilePaths).some(
				(filePath) => this.storedResults.get(filePath)?.isGlobalDependency,
			);

		const lintPass = async (passFilePaths: Set<string>) => {
			const results = await this.lintFiles(passFilePaths, options);
			for (const [filePath, fileResults] of results) {
				allResults.set(filePath, fileResults);
				if (fileResults.isGlobalDependency) {
					changedGlobalDependency = true;
				}
			}

			await options?.onResults?.(results);
		};

		await lintPass(changedFilePaths);

		if (!changedGlobalDependency) {
			await lintPass(dependentFilePaths.difference(allResults));
		}

		if (changedGlobalDependency) {
			await lintPass(new Set(this.storedResults.keys()).difference(allResults));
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

		const reportsByFilePath = await runRules(
			languageFilesByFilePath,
			this.#rulesOptionsByFile,
			this.#host,
		);
		const filesResults = new Map<string, FinalizedFileResults>();

		for (const [filePath, languageAndFiles] of languageFilesByFilePath) {
			const fileResults = finalizeFileResults(
				filePath,
				languageAndFiles,
				reportsByFilePath.get(filePath),
				this.#host,
				timestamp,
				options?.skipLanguageReports,
			);

			filesResults.set(filePath, fileResults);
			this.#storeResults(filePath, fileResults);
		}
		for (const filePath of filePathsToLint) {
			this.#pendingFilePaths.delete(filePath);
		}

		return filesResults;
	}

	restoreCachedResults(cached: Map<string, FileCacheStorage>): void {
		for (const [filePath, cachedStorage] of cached) {
			this.#storeResults(filePath, {
				dependencies: new Set(cachedStorage.dependencies),
				isGlobalDependency: cachedStorage.isGlobalDependency ?? false,
				languageReports: cachedStorage.languageReports ?? [],
				reports: cachedStorage.reports ?? [],
				timestamp: cachedStorage.timestamp,
			});
		}
	}

	[Symbol.dispose](): void {
		for (const [, fileFactory] of this.#languageFileFactories.entries()) {
			fileFactory[Symbol.dispose]?.();
		}
	}

	#resolveFilePaths(filePaths: Iterable<string>): Set<string> {
		const resolvedFilePaths = new Set<string>();

		for (const filePath of filePaths) {
			const lintedFilePath = this.#filePathByKey.get(this.#toPathKey(filePath));
			if (lintedFilePath != null) {
				resolvedFilePaths.add(lintedFilePath);
			}
		}

		return resolvedFilePaths;
	}

	#storeResults(filePath: string, fileResults: FinalizedFileResults): void {
		const previous = this.storedResults.get(filePath);
		if (previous) {
			for (const dependencyKey of previous.dependencies) {
				const dependents = this.#dependentsByDependencyKey.get(dependencyKey);
				if (dependents?.delete(filePath) && !dependents.size) {
					this.#dependentsByDependencyKey.delete(dependencyKey);
				}
			}
		}

		this.storedResults.set(filePath, fileResults);

		for (const dependencyKey of fileResults.dependencies) {
			let dependents = this.#dependentsByDependencyKey.get(dependencyKey);
			if (dependents == null) {
				dependents = new Set();
				this.#dependentsByDependencyKey.set(dependencyKey, dependents);
			}
			dependents.add(filePath);
		}
	}

	#toPathKey(filePath: string): string {
		return pathKey(
			isAbsolute(filePath)
				? filePath
				: resolve(this.#host.getCurrentDirectory(), filePath),
			this.#caseSensitiveFS,
		);
	}
}
