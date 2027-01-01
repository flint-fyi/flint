import { CachedFactory } from "cached-factory";

import { nullThrows } from "@flint.fyi/utils";

import type { LinterHost } from "../types/host.ts";
import type { LanguageBase } from "../types/languages.ts";
import type { AnyRule } from "../types/rules.ts";

/**
 * File paths to lint together, in the order each language wants them created.
 */
export type FilePathGroup = ReadonlyMap<LanguageBase, readonly string[]>;

/**
 * Splits file paths into groups that can be linted and released one at a time.
 * A file linted by several languages is in one group, chosen by the first language that groups it.
 * Files no language groups share the last group.
 */
export function collectFilePathGroups(
	rulesOptionsByFile: ReadonlyMap<AnyRule, ReadonlyMap<string, unknown>>,
	host: LinterHost,
	filePaths: ReadonlySet<string>,
): FilePathGroup[] {
	const filePathsByLanguage = new CachedFactory<LanguageBase, Set<string>>(
		() => new Set(),
	);

	for (const [rule, optionsByFile] of rulesOptionsByFile) {
		for (const filePath of optionsByFile.keys()) {
			if (filePaths.has(filePath)) {
				filePathsByLanguage.get(rule.language).add(filePath);
			}
		}
	}

	const groups: Map<LanguageBase, string[]>[] = [];
	const groupByFilePath = new Map<string, Map<LanguageBase, string[]>>();
	const orderedFilePathsByLanguage = new Map<LanguageBase, string[]>();

	function addGroup(groupFilePaths: readonly string[]): void {
		const group = new Map<LanguageBase, string[]>();
		const ungroupedFilePaths = groupFilePaths.filter(
			(filePath) => !groupByFilePath.has(filePath),
		);
		if (!ungroupedFilePaths.length) {
			return;
		}

		groups.push(group);
		for (const filePath of ungroupedFilePaths) {
			groupByFilePath.set(filePath, group);
		}
	}

	for (const [language, languageFilePaths] of filePathsByLanguage.entries()) {
		const paths = [...languageFilePaths];
		const languageGroups = language.groupFilePaths?.(paths, host);
		for (const group of languageGroups ?? []) {
			addGroup(group);
		}
		orderedFilePathsByLanguage.set(
			language,
			languageGroups?.flat() ?? language.orderFilePaths?.(paths, host) ?? paths,
		);
	}

	addGroup([...orderedFilePathsByLanguage.values()].flat());

	for (const [language, orderedFilePaths] of orderedFilePathsByLanguage) {
		for (const filePath of orderedFilePaths) {
			const group = nullThrows(
				groupByFilePath.get(filePath),
				`Expected ${filePath} to be in a group`,
			);
			const groupFilePaths = group.get(language);
			if (groupFilePaths) {
				groupFilePaths.push(filePath);
			} else {
				group.set(language, [filePath]);
			}
		}
	}

	return groups;
}
