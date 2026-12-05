import { debugForFile } from "debug-for-file";

import type {
	FileAboutData,
	FileVisitors,
	Language,
	LanguageDefinition,
	LanguageFile,
} from "../types/languages.ts";
import { groupFileVisitors } from "./groupFileVisitors.ts";
import { makeDisposable } from "./makeDisposable.ts";

const log = debugForFile(import.meta.url);

export function createLanguage<
	AstNodesByName,
	FileServices extends object = object,
>(
	languageDefinition: LanguageDefinition<AstNodesByName, FileServices>,
): Language<AstNodesByName, FileServices> {
	const language: Language<AstNodesByName, FileServices> = {
		about: languageDefinition.about,
		...(languageDefinition.orderFilePaths && {
			orderFilePaths: languageDefinition.orderFilePaths,
		}),

		createFileFactory(host) {
			log(
				"Creating file factory for language: %s",
				languageDefinition.about.name,
			);

			const fileFactoryDefinition = languageDefinition.createFileFactory(host);

			const fileFactory = {
				...fileFactoryDefinition,
				createFile: (data: FileAboutData): LanguageFile<FileServices> => {
					const file = fileFactoryDefinition.createFile(data);

					return {
						...makeDisposable(file),
						runFileVisitors: (fileVisitors) => {
							const visitors = groupFileVisitors(
								// Visitors arrive erased from the runner, which pairs them with this file by rule.language.
								// Removing this assertion needs rules to carry their language's types (see #4126's follow-up).
								fileVisitors as readonly FileVisitors<
									AstNodesByName,
									FileServices
								>[],
							);
							if (!visitors.enter && !visitors.exit) {
								return;
							}

							file.runFileVisitors(visitors);
						},
					};
				},
			};

			log("Created file factory.");

			return fileFactory;
		},

		createRule(ruleDefinition) {
			return {
				...ruleDefinition,
				language,
			};
		},
	};

	return language;
}
