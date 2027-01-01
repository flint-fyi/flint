import type { CachedFactory } from "cached-factory";
import { resolve } from "pathe";

import { nullThrows } from "@flint.fyi/utils";

import type { LinterHost } from "../types/host.ts";
import type { LanguageBase, LanguageFileFactory } from "../types/languages.ts";
import type { FilePathGroup } from "./collectFilePathGroups.ts";
import type { LanguageAndFile } from "./types.ts";

export function collectLanguageFilesByFilePath(
	filePathGroup: FilePathGroup,
	host: LinterHost,
	languageFileFactories: CachedFactory<LanguageBase, LanguageFileFactory>,
	files: DisposableStack,
): Map<string, LanguageAndFile[]> {
	const languageFilesByFilePath = new Map<string, LanguageAndFile[]>();

	for (const [language, filePaths] of filePathGroup) {
		const languageFileFactory = languageFileFactories.get(language);

		for (const filePath of filePaths) {
			const file = files.use(
				languageFileFactory.createFile({
					filePath,
					filePathAbsolute: resolve(host.getCurrentDirectory(), filePath),
					sourceText: nullThrows(
						// TODO: switch to read this async
						host.readFileSync(filePath),
						`Expected ${filePath} to exist`,
					),
				}),
			);
			const languageAndFiles = languageFilesByFilePath.get(filePath);
			if (languageAndFiles) {
				languageAndFiles.push({ file, language });
			} else {
				languageFilesByFilePath.set(filePath, [{ file, language }]);
			}
		}
	}

	return languageFilesByFilePath;
}
