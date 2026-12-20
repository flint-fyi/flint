import { CachedFactory } from "cached-factory";
import { debugForFile } from "debug-for-file";

import { parseOptions } from "../running/parseOptions.ts";
import type {
	FileAboutData,
	FileVisitors,
	Language,
	LanguageCreateRule,
	LanguageDefinition,
	LanguageFile,
	LanguageFileDefinition,
} from "../types/languages.ts";
import type {
	Rule,
	RuleAbout,
	RuleDefinition,
	RuleVisitors,
} from "../types/rules.ts";
import type {
	AnyOptionalSchema,
	InferredOutputObject,
} from "../types/shapes.ts";
import { groupFileVisitors } from "./groupFileVisitors.ts";
import { makeDisposable } from "./makeDisposable.ts";

const log = debugForFile(import.meta.url);

/**
 * A file this language created, along with the visitors rules have added for it.
 */
interface FileState<AstNodesByName, FileServices extends object> {
	definition: LanguageFileDefinition<AstNodesByName, FileServices>;
	fileVisitors: FileVisitors<AstNodesByName>[];

	/**
	 * Points each added rule's bound visitors at that rule's services for this file.
	 */
	useServices: ((overrides?: Partial<FileServices>) => void)[];
}

/**
 * The services a rule's bound visitors pass to its visitors, for the file being visited.
 */
interface ServicesSlot<Services> {
	services: Services;
}

export function createLanguage<
	AstNodesByName,
	FileServices extends object = object,
>(
	languageDefinition: LanguageDefinition<AstNodesByName, FileServices>,
): Language<AstNodesByName, FileServices> {
	// Rules find their typed file state here, since the linter only passes them a LanguageFile.
	const fileStates = new WeakMap<
		LanguageFile,
		FileState<AstNodesByName, FileServices>
	>();

	function createRuleWithServices<Extra extends object>(
		noExtraServices: Partial<Extra>,
	): LanguageCreateRule<AstNodesByName, FileServices & Partial<Extra>> {
		type VisitorServices<OptionsSchema extends AnyOptionalSchema | undefined> =
			FileServices &
				Partial<Extra> & { options: InferredOutputObject<OptionsSchema> };

		return function createRule<
			const About extends RuleAbout,
			const MessageId extends string,
			OptionsSchema extends AnyOptionalSchema | undefined = undefined,
		>(
			ruleDefinition: RuleDefinition<
				About,
				AstNodesByName,
				FileServices & Partial<Extra>,
				MessageId,
				OptionsSchema
			>,
		): Rule<About, MessageId, OptionsSchema> {
			return {
				about: ruleDefinition.about,
				language,
				messages: ruleDefinition.messages,
				...(ruleDefinition.options && { options: ruleDefinition.options }),

				async setup(context) {
					const runtime = await ruleDefinition.setup(context);
					if (!runtime) {
						return;
					}

					const { visitors, ...rest } = runtime;
					if (!visitors) {
						return rest;
					}

					const schema = ruleDefinition.options;
					const parsedOptionsByOptions =
						schema &&
						new CachedFactory((options: unknown) =>
							parseOptions<OptionsSchema>(schema, options),
						);
					const createServices = (
						definition: LanguageFileDefinition<AstNodesByName, FileServices>,
						options: unknown,
					): VisitorServices<OptionsSchema> => ({
						options: parsedOptionsByOptions
							? parsedOptionsByOptions.get(options)
							: parseOptions<OptionsSchema>(undefined, options),
						...noExtraServices,
						...definition.services,
					});

					// Visitors are bound once, on the first file, to a slot each file fills before it's visited.
					let slot: ServicesSlot<VisitorServices<OptionsSchema>> | undefined;
					let boundVisitors: FileVisitors<AstNodesByName> | undefined;

					return {
						...rest,
						addFileVisitors(file, options) {
							const state = fileStates.get(file);
							if (!state) {
								throw new Error(
									`Rule "${ruleDefinition.about.id}" was given a file not created by the ${languageDefinition.about.name} language.`,
								);
							}

							const services = createServices(state.definition, options);
							const ruleSlot = (slot ??= { services });
							boundVisitors ??= bindVisitors(visitors, ruleSlot);

							state.fileVisitors.push(boundVisitors);
							state.useServices.push((overrides) => {
								ruleSlot.services = overrides
									? { ...services, ...overrides }
									: services;
							});
						},
					};
				},
			};
		};
	}

	const language: Language<AstNodesByName, FileServices> = {
		about: languageDefinition.about,
		...(languageDefinition.getCacheKey && {
			getCacheKey: languageDefinition.getCacheKey,
		}),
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
				// `prepareFiles` (optional) passes through from the spread unchanged;
				// only `createFile` and disposal need wrapping.
				...fileFactoryDefinition,
				createFile: (data: FileAboutData) => {
					const definition = fileFactoryDefinition.createFile(data);
					const state: FileState<AstNodesByName, FileServices> = {
						definition,
						fileVisitors: [],
						useServices: [],
					};
					const file: LanguageFile = {
						...makeDisposable(definition),
						runFileVisitors: () => {
							if (!state.fileVisitors.length) {
								return;
							}

							log(
								"Running %d rules on file path %s",
								state.fileVisitors.length,
								data.filePath,
							);

							const { useServices } = state;
							const useAllServices = (
								overrides?: Partial<FileServices>,
							): void => {
								for (const useRuleServices of useServices) {
									useRuleServices(overrides);
								}
							};
							useAllServices();

							const visitors = groupFileVisitors(state.fileVisitors);
							state.fileVisitors = [];
							state.useServices = [];

							if (visitors.enter || visitors.exit) {
								definition.runFileVisitors(visitors, (overrides, run) => {
									useAllServices(overrides);
									try {
										run();
									} finally {
										useAllServices();
									}
								});
							}
						},
					};

					fileStates.set(file, state);

					return file;
				},
				[Symbol.dispose]: () => fileFactoryDefinition[Symbol.dispose]?.(),
			};

			log("Created file factory.");

			return fileFactory;
		},

		createRule: createRuleWithServices({}),

		extendServices<Extra extends object>() {
			const noExtraServices: Partial<Extra> = {};

			return {
				...language,
				createRule: createRuleWithServices(noExtraServices),
			};
		},
	};

	return language;
}

function bindVisitors<AstNodesByName, Services extends object>(
	visitors: RuleVisitors<AstNodesByName, Services>,
	slot: ServicesSlot<Services>,
): FileVisitors<AstNodesByName> {
	const bound: FileVisitors<AstNodesByName> = {};

	for (const key in visitors) {
		const visitor = visitors[key];
		if (visitor) {
			bound[key] = (node) => {
				visitor(node, slot.services);
			};
		}
	}

	return bound;
}
