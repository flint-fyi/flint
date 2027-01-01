import { suggestionsForWord, type DocumentValidator } from "cspell-lib";
import { resolve } from "pathe";

import type { Suggestion } from "@flint.fyi/core";
import { textLanguage } from "@flint.fyi/text-language";
import { parseJsonSafe } from "@flint.fyi/utils";

import { createDocumentValidator } from "./createDocumentValidator.ts";
import { ruleCreator } from "./ruleCreator.ts";

interface CSpellConfigLike {
	words?: string[];
}

interface FileTask {
	documentValidatorTask: Promise<DocumentValidator | undefined>;
	filePath: string;
	text: string;
}

function createIssueMessage(withReplacement?: boolean) {
	return {
		primary: 'Forbidden or unknown word: "{{ word }}".',
		secondary: [
			'The word "{{ word }}" is not in the project\'s dictionary (cspell.json).',
			"If it's intentional, add it to cspell.json under `words`.",
		],
		suggestions: [
			'Add "{{ word }}" to dictionary.',
			...(withReplacement
				? ['Replace with "{{ replacement }}" or another known word.']
				: []),
		],
	};
}

export default ruleCreator.createRule(textLanguage, {
	about: {
		description: "Runs the CSpell spell checker on any source code file.",
		id: "cspell",
		presets: ["logical"],
	},
	messages: {
		issue: createIssueMessage(),
		issueWithReplacement: createIssueMessage(true),
	},
	setup(context) {
		const fileTasks: FileTask[] = [];

		const cwd = context.host.getCurrentDirectory();
		const cspellJsonPath = resolve(cwd, "cspell.json");

		const configTextPromise = context.host.readFile(cspellJsonPath);
		const configPromise = (async () => {
			const configText = await configTextPromise;
			return (parseJsonSafe(configText) as CSpellConfigLike | undefined) ?? {};
		})();

		return {
			dependencies: ["cspell.json"],
			teardown: async () => {
				const tasks = await Promise.all(
					fileTasks.map(async (task) => {
						return {
							documentValidator: await task.documentValidatorTask,
							task,
						};
					}),
				);

				await Promise.all(
					tasks.map(async ({ documentValidator, task: { filePath, text } }) => {
						if (!documentValidator) {
							return [];
						}

						const ranges = context.getSpellCheckRanges(filePath) ?? [
							{ begin: 0, end: text.length },
						];
						const issues = ranges.flatMap(({ begin, end }) =>
							documentValidator.checkText([begin, end], undefined, undefined),
						);

						const finalizedSettings =
							documentValidator.getFinalizedDocSettings();

						return await Promise.all(
							issues.map(async (issue) => {
								const issueRange = {
									begin: issue.offset,
									end: issue.offset + (issue.length ?? issue.text.length),
								};

								const suggestionsResults = await suggestionsForWord(
									issue.text,
									{
										...finalizedSettings,
										numSuggestions: 1,
									},
								);

								const firstSuggestion = suggestionsResults.suggestions[0];
								const isValidSuggestion =
									firstSuggestion &&
									!firstSuggestion.forbidden &&
									!firstSuggestion.noSuggest;

								const replacement = isValidSuggestion
									? (firstSuggestion.wordAdjustedToMatchCase ??
										firstSuggestion.word)
									: undefined;

								const data: Record<string, string> = {
									word: issue.text,
									...(replacement && { replacement }),
								};

								const [configText, config] = await Promise.all([
									configTextPromise,
									configPromise,
								]);

								const words = config.words ?? [];
								const suggestions: Suggestion[] = [
									{
										files: {
											[cspellJsonPath]: words.includes(issue.text)
												? []
												: [
														{
															range: {
																begin: 0,
																end: configText?.length ?? 0,
															},
															text: JSON.stringify({
																...config,
																words: [...words, issue.text],
															}),
														},
													],
										},
										id: "addWordToWords",
									},
								];

								context.report({
									data,
									filePath,
									message: replacement ? "issueWithReplacement" : "issue",
									range: issueRange,
									suggestions,
								});
							}),
						);
					}),
				);
			},
			visitors: {
				file: (text, { filePath, filePathAbsolute }) => {
					fileTasks.push({
						documentValidatorTask: (async () =>
							createDocumentValidator(
								cwd,
								filePathAbsolute,
								text,
								await configPromise,
							))(),
						filePath,
						text,
					});
				},
			},
		};
	},
});
