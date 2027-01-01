import { CachedFactory } from "cached-factory";
import { debugForFile } from "debug-for-file";

import type { LinterHost } from "../types/host.ts";
import type {
	LanguageBase,
	LanguageFile,
	LanguageFileBase,
} from "../types/languages.ts";
import type { FileReport, RuleReport } from "../types/reports.ts";
import type {
	AddFileVisitors,
	AnyRule,
	BoundRuleRuntime,
} from "../types/rules.ts";
import { processRuleReport } from "./processRuleReport.ts";
import type { LanguageAndFile } from "./types.ts";

const log = debugForFile(import.meta.url);

interface DeferredReport {
	ruleReport: RuleReport;
	state: RuleState;
}

interface RuleState {
	optionsByFilePath: Map<string, object>;
	reportsByFilePath: CachedFactory<string, FileReport[]>;
	rule: AnyRule;
	runtime: BoundRuleRuntime | undefined;
}

interface VisitingRuleState {
	addFileVisitors: AddFileVisitors;
	optionsByFilePath: Map<string, object>;
}

/**
 * Runs rules on groups of files, setting up and tearing down each rule once for all groups.
 * @param languageFileGroups Groups of language files by file path.
 * Each group's files may be disposed once the next group is requested.
 */
export async function runRules(
	languageFileGroups: Iterable<ReadonlyMap<string, LanguageAndFile[]>>,
	rulesOptionsByFile: ReadonlyMap<AnyRule, Map<string, object>>,
	host: LinterHost,
): Promise<CachedFactory<string, FileReport[]>> {
	// 1. Set up each rule's runtime, which receives and processes its reports
	const deferredReports = new Map<string, DeferredReport[]>();
	const reportTargetsByPath = new Map<string, LanguageFileBase>();
	let currentFile: LanguageFile | undefined;
	let visitedAllGroups = false;

	function addReport(
		{ reportsByFilePath, rule }: RuleState,
		targetFile: LanguageFileBase | undefined,
		ruleReport: RuleReport,
	): void {
		if (targetFile == null) {
			throw new Error(
				`Rule "${rule.about.id}" reported on file "${ruleReport.filePath}" which is not part of the current lint run.`,
			);
		}

		const processedReport = processRuleReport(targetFile, rule, ruleReport);
		if (processedReport == null) {
			return;
		}

		log(
			"Adding %s report for file path %s",
			ruleReport.message,
			targetFile.about.filePath,
		);

		reportsByFilePath.get(targetFile.about.filePath).push(processedReport);
	}

	const ruleStates = Array.from(
		rulesOptionsByFile,
		([rule, optionsByFilePath]): RuleState => ({
			optionsByFilePath,
			reportsByFilePath: new CachedFactory<string, FileReport[]>(() => []),
			rule,
			runtime: undefined,
		}),
	);

	await Promise.all(
		ruleStates.map(async (state) => {
			state.runtime = await state.rule.setup({
				host,
				report(ruleReport) {
					const { filePath } = ruleReport;
					if (filePath == null) {
						addReport(state, currentFile, ruleReport);
						return;
					}

					const targetFile = reportTargetsByPath.get(filePath);
					if (targetFile || visitedAllGroups) {
						addReport(state, targetFile, ruleReport);
					} else {
						const pending = deferredReports.get(filePath) ?? [];
						pending.push({ ruleReport, state });
						deferredReports.set(filePath, pending);
					}
				},
			});
		}),
	);

	// 2. Index rule states with visitors by language
	const statesByLanguage = new Map<LanguageBase, VisitingRuleState[]>();

	for (const state of ruleStates) {
		const addFileVisitors = state.runtime?.addFileVisitors;
		if (!addFileVisitors) {
			continue;
		}

		const statesForLanguage = statesByLanguage.get(state.rule.language);
		const visitingState: VisitingRuleState = {
			addFileVisitors,
			optionsByFilePath: state.optionsByFilePath,
		};

		if (statesForLanguage) {
			statesForLanguage.push(visitingState);
		} else {
			statesByLanguage.set(state.rule.language, [visitingState]);
		}
	}

	// 3. For each language under each group's files, run its rule visitors
	for (const languageFilesByFilePath of languageFileGroups) {
		for (const languageAndFiles of languageFilesByFilePath.values()) {
			const file = languageAndFiles.at(-1)?.file;
			if (!file) {
				continue;
			}
			const target = createReportTarget(file);
			const { filePath } = file.about;
			reportTargetsByPath.set(filePath, target);
			for (const { ruleReport, state } of deferredReports.get(filePath) ?? []) {
				addReport(state, target, ruleReport);
			}
			deferredReports.delete(filePath);
		}

		for (const [filePath, languageAndFiles] of languageFilesByFilePath) {
			for (const { file, language } of languageAndFiles) {
				const statesForLanguage = statesByLanguage.get(language);
				if (!statesForLanguage) {
					continue;
				}

				for (const {
					addFileVisitors,
					optionsByFilePath,
				} of statesForLanguage) {
					const options = optionsByFilePath.get(filePath);
					if (options !== undefined) {
						addFileVisitors(file, options);
					}
				}

				currentFile = file;
				file.runFileVisitors();
				currentFile = undefined;
			}
		}
	}
	visitedAllGroups = true;

	// 4. Any remaining reports name files outside this run.
	for (const pending of deferredReports.values()) {
		for (const { ruleReport, state } of pending) {
			addReport(state, undefined, ruleReport);
		}
	}

	// 5. Run each rule's teardown, which may report on any file by path
	await Promise.all(
		ruleStates.map(async (state) => {
			await state.runtime?.teardown?.();
		}),
	);

	// 6. Join each rule's reports together, keeping rules in configuration order
	const reportsByFilePath = new CachedFactory<string, FileReport[]>(() => []);

	for (const state of ruleStates) {
		for (const [filePath, reports] of state.reportsByFilePath.entries()) {
			reportsByFilePath.get(filePath).push(...reports);
		}
	}

	return reportsByFilePath;
}

/**
 * Keeps only what reports on a file need, since the file itself can retain its whole project.
 */
function createReportTarget({
	about,
	adjustReportRange,
}: LanguageFile): LanguageFileBase {
	return { about, ...(adjustReportRange && { adjustReportRange }) };
}
