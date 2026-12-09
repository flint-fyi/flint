import { CachedFactory } from "cached-factory";
import { debugForFile } from "debug-for-file";

import type {
	FileAboutData,
	Language,
	LanguageDefinition,
	LanguageFile,
} from "../types/languages.ts";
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
				createFile: (data: FileAboutData): LanguageFile => {
					const file = fileFactoryDefinition.createFile(data);
					if (!file.runFileVisitors) {
						return makeDisposable(file);
					}

					const { runFileVisitors, services, ...rest } = file;
					const servicesByOptions = new CachedFactory<unknown, FileServices>(
						(options) => ({ options, ...services }),
					);

					return {
						...makeDisposable(rest),
						runFileVisitors: (ruleVisitors) => {
							runFileVisitors(
								ruleVisitors.map(({ options, visitors }) => ({
									services: servicesByOptions.get(options),
									visitors,
								})),
							);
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
