import { CachedFactory } from "cached-factory";
import { isAbsolute, resolve } from "pathe";

import {
	isInstalledPath,
	nullThrows,
	pathKey,
	type PromiseOrSync,
} from "@flint.fyi/utils";

import { collectTransitiveDependents } from "../cache/collectTransitiveDependents.ts";
import type { FileCacheStorage } from "../types/cache.ts";
import type { ProcessedConfigDefinition } from "../types/configs.ts";
import type { LinterHost } from "../types/host.ts";
import type {
	AnyLanguage,
	AnyLanguageFileFactory,
} from "../types/languages.ts";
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

export interface LintSessionChangedLintOptions extends LintSessionLintOptions {
	onResults?: (
		results: Map<string, FinalizedFileResults>,
	) => PromiseOrSync<void>;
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
	readonly #host: LinterHost;
	readonly #languageFileFactories: CachedFactory<
		AnyLanguage,
		AnyLanguageFileFactory
	>;
	readonly #rulesOptionsByFile: Map<AnyRule, Map<string, object>>;

	/**
	 * Text the session first read from each path that isn't a linted file or in an installed package, by path key.
	 * Install state files already invalidate the cache for installed packages, so they're never cache dependencies.
	 */
	readonly #textsRead = new Map<string, string>();

	private constructor(
		allFilePaths: Set<string>,
		rulesOptionsByFile: Map<AnyRule, Map<string, object>>,
		host: LinterHost,
	) {
		this.allFilePaths = allFilePaths;
		this.#caseSensitiveFS = host.isCaseSensitiveFS();
		const recordTextRead = (filePath: string, text: string | undefined) => {
			const key = this.#toPathKey(filePath);
			if (
				text !== undefined &&
				!this.#filePathByKey.has(key) &&
				!this.#textsRead.has(key) &&
				!isInstalledPath(key)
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
		this.#languageFileFactories = new CachedFactory((language: AnyLanguage) =>
			language.createFileFactory(this.#host),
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
			collectRulesOptionsByFile(useDefinitions),
			host,
		);
	}

	hasDependents(filePath: string): boolean {
		return this.#dependentsByDependencyKey.has(this.#toPathKey(filePath));
	}

	hasFilePath(filePath: string): boolean {
		return this.#filePathByKey.has(this.#toPathKey(filePath));
	}

	/**
	 * Content hashes of the text the session first read from each path, for the paths it read that aren't linted files or in installed packages.
	 */
	async hashTextsRead(
		filePaths: Iterable<string>,
	): Promise<Map<string, string>> {
		const hashes = new Map<string, string>();
		await Promise.all(
			Array.from(new Set(filePaths), async (filePath) => {
				const text = this.#textsRead.get(this.#toPathKey(filePath));
				if (text !== undefined) {
					hashes.set(filePath, await hashText(text));
				}
			}),
		);
		return hashes;
	}

	async lintChangedFiles(
		filePaths: Iterable<string>,
		options?: LintSessionChangedLintOptions,
	): Promise<Map<string, FinalizedFileResults>> {
		const changedPaths = Array.from(filePaths);
		const changedKeys = new Set(
			changedPaths.map((filePath) => this.#toPathKey(filePath)),
		);
		const changedFilePaths = this.#resolveFilePaths(changedPaths);
		const allResults = new Map<string, FinalizedFileResults>();
		let changedGlobalDependency = Array.from(changedFilePaths).some(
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
			await lintPass(
				collectTransitiveDependents(
					changedKeys,
					(dependencyKey) => this.#dependentsByDependencyKey.get(dependencyKey),
					(filePath) => this.#toPathKey(filePath),
				).difference(allResults),
			);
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
		const filePathsToLint = this.#resolveFilePaths(filePaths);
		if (!filePathsToLint.size) {
			return new Map();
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
					this.#host,
					options?.skipLanguageReports,
				),
				hash: nullThrows(hashes.get(filePath), "File hash exists"),
			};

			filesResults.set(filePath, fileResults);
			this.#storeResults(filePath, fileResults);
		}

		return filesResults;
	}

	restoreCachedResults(cached: Map<string, FileCacheStorage>): void {
		for (const [filePath, cachedStorage] of cached) {
			this.#storeResults(filePath, {
				dependencies: new Set(cachedStorage.dependencies),
				hash: cachedStorage.hash,
				isGlobalDependency: cachedStorage.isGlobalDependency ?? false,
				languageReports: cachedStorage.languageReports ?? [],
				reports: cachedStorage.reports ?? [],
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
