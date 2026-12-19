import { CachedFactory } from "cached-factory";
import { debugForFile } from "debug-for-file";

import type { LinterHost } from "../types/host.ts";
import type {
	AnyLanguage,
	AnyLanguageFile,
	FileVisitors,
} from "../types/languages.ts";
import type { FileReport } from "../types/reports.ts";
import type { AnyRule, RuleRuntime } from "../types/rules.ts";
import type {
	AnyOptionalSchema,
	InferredInputObject,
} from "../types/shapes.ts";
import { parseOptions } from "./parseOptions.ts";
import { processRuleReport } from "./processRuleReport.ts";
import type { LanguageAndFile } from "./types.ts";

const log = debugForFile(import.meta.url);

interface RuleResults {
	dependenciesByFilePath: CachedFactory<string, Set<string>>;
	reportsByFilePath: CachedFactory<string, FileReport[]>;
}

interface RuleState {
	optionsByFilePath: Map<string, object>;
	parsedOptionsByOptions: Map<object, object | undefined>;
	reportsByFilePath: CachedFactory<string, FileReport[]>;
	rule: AnyRule;
	runtime: RuleRuntime<object, object> | undefined;
}

interface VisitingRuleState extends RuleState {
	visitors: object;
}

export async function runRules(
	languageFilesByFilePath: ReadonlyMap<string, LanguageAndFile[]>,
	rulesOptionsByFile: ReadonlyMap<AnyRule, Map<string, object>>,
	host: LinterHost,
): Promise<RuleResults> {
	// 1. Collect every file being linted, for reports that name their file path
	const fileByPath = new Map<string, AnyLanguageFile>();

	for (const languageAndFiles of languageFilesByFilePath.values()) {
		for (const { file } of languageAndFiles) {
			fileByPath.set(file.about.filePath, file);
		}
	}

	// 2. Set up each rule's runtime, which receives and processes its reports
	let currentFile: AnyLanguageFile | undefined;

	const ruleStates = Array.from(
		rulesOptionsByFile,
		([rule, optionsByFilePath]): RuleState => ({
			optionsByFilePath,
			parsedOptionsByOptions: new Map(),
			reportsByFilePath: new CachedFactory<string, FileReport[]>(() => []),
			rule,
			runtime: undefined,
		}),
	);

	await Promise.all(
		ruleStates.map(async (state) => {
			const { reportsByFilePath, rule } = state;

			state.runtime = await rule.setup({
				host,
				report(ruleReport) {
					const targetFile =
						ruleReport.filePath == null
							? currentFile
							: fileByPath.get(ruleReport.filePath);

					if (targetFile == null) {
						throw new Error(
							`Rule "${rule.about.id}" reported on file "${ruleReport.filePath}" which is not part of the current lint run.`,
						);
					}

					const processedReport = processRuleReport(
						targetFile,
						rule,
						ruleReport,
					);
					if (processedReport == null) {
						return;
					}

					log(
						"Adding %s report for file path %s",
						ruleReport.message,
						targetFile.about.filePath,
					);

					reportsByFilePath
						.get(targetFile.about.filePath)
						.push(processedReport);
				},
			});
		}),
	);

	// 3. Attribute each rule's dependencies to every file it runs on
	const dependenciesByFilePath = new CachedFactory<string, Set<string>>(
		() => new Set(),
	);
	const statesWithDependencies = ruleStates.filter(
		(state) => state.runtime?.dependencies?.length,
	);

	for (const filePath of languageFilesByFilePath.keys()) {
		for (const { optionsByFilePath, runtime } of statesWithDependencies) {
			if (!optionsByFilePath.has(filePath)) {
				continue;
			}

			const fileDependencies = dependenciesByFilePath.get(filePath);
			for (const dependency of runtime?.dependencies ?? []) {
				fileDependencies.add(dependency);
			}
		}
	}

	// 4. Index rule states with visitors by language
	const statesByLanguage = new Map<AnyLanguage, VisitingRuleState[]>();

	for (const state of ruleStates) {
		const { visitors } = state.runtime ?? {};
		if (!visitors) {
			continue;
		}

		const statesForLanguage = statesByLanguage.get(state.rule.language);
		const visitingState: VisitingRuleState = { ...state, visitors };

		if (statesForLanguage) {
			statesForLanguage.push(visitingState);
		} else {
			statesByLanguage.set(state.rule.language, [visitingState]);
		}
	}

	// 5. For each language under each file, run its rule visitors
	for (const [filePath, languageAndFiles] of languageFilesByFilePath) {
		for (const { file, language } of languageAndFiles) {
			const statesForLanguage = statesByLanguage.get(language);
			if (!statesForLanguage) {
				continue;
			}

			const fileVisitors = collectFileVisitors(
				statesForLanguage,
				file,
				filePath,
			);
			if (!fileVisitors.length) {
				continue;
			}

			log("Running %d rules on file path %s", fileVisitors.length, filePath);

			currentFile = file;
			file.runFileVisitors(fileVisitors);
			currentFile = undefined;
		}
	}

	// 6. Run each rule's teardown, which may report on any file by path
	await Promise.all(
		ruleStates.map(async (state) => {
			await state.runtime?.teardown?.();
		}),
	);

	// 7. Join each rule's reports together, keeping rules in configuration order
	const reportsByFilePath = new CachedFactory<string, FileReport[]>(() => []);

	for (const state of ruleStates) {
		for (const [filePath, reports] of state.reportsByFilePath.entries()) {
			reportsByFilePath.get(filePath).push(...reports);
		}
	}

	return { dependenciesByFilePath, reportsByFilePath };
}

function collectFileVisitors(
	statesForLanguage: readonly VisitingRuleState[],
	file: AnyLanguageFile,
	filePath: string,
) {
	const fileVisitors: FileVisitors<object, object>[] = [];
	const servicesByParsedOptions = new CachedFactory<object | undefined, object>(
		(parsedOptions) => ({ options: parsedOptions, ...file.services }),
	);

	for (const state of statesForLanguage) {
		const options = state.optionsByFilePath.get(filePath);
		if (options === undefined) {
			continue;
		}

		const parsedOptions = getParsedOptions(state, options);

		fileVisitors.push({
			services: servicesByParsedOptions.get(parsedOptions),
			visitors: state.visitors,
		});
	}

	return fileVisitors;
}

function getParsedOptions(state: VisitingRuleState, options: object) {
	const { rule } = state;
	if (rule.options === undefined) {
		return;
	}

	let parsedOptions = state.parsedOptionsByOptions.get(options);

	if (parsedOptions === undefined) {
		parsedOptions = parseOptions(
			rule.options,
			// TODO: Figure out a way around the type assertion...
			options as InferredInputObject<AnyOptionalSchema>,
		);
		state.parsedOptionsByOptions.set(options, parsedOptions);
	}

	return parsedOptions;
}
