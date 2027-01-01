import { visit } from "unist-util-visit";
import { parse, type Root, type YAMLSyntaxError } from "yaml-unist-parser";

import {
	createLanguage,
	runFileVisitorSubscriptions,
	type FileAboutData,
	type Language,
	type LanguageReports,
} from "@flint.fyi/core";
import { assert } from "@flint.fyi/utils";

import { parseDirectivesFromYamlFile } from "./directives/parseDirectivesFromYamlFile.ts";
import type { YamlNodeVisitors } from "./nodes.ts";

export interface YamlFileServices {
	filePath: string;
	root: Root;
	sourceText: string;
}

export const yamlLanguage: Language<YamlNodeVisitors, YamlFileServices> =
	createLanguage({
		about: {
			name: "YAML",
		},
		createFileFactory: () => {
			return {
				createFile: (data) => {
					const { languageReports, root } = parseYaml(data);
					if (!root) {
						return {
							about: data,
							getLanguageReports: () => languageReports,
						};
					}

					return {
						...parseDirectivesFromYamlFile(root, data.sourceText),
						about: data,
						getLanguageReports: () => languageReports,
						runFileVisitors: ({ enter, exit }) => {
							visit(root, {
								enter(node) {
									if (enter) {
										runFileVisitorSubscriptions(enter, node);
									}
								},
								exit(node) {
									if (exit) {
										runFileVisitorSubscriptions(exit, node);
									}
								},
							});
						},
						services: {
							filePath: data.filePath,
							root,
							sourceText: data.sourceText,
						},
					};
				},
			};
		},
	});

function parseYaml({ filePath, sourceText }: FileAboutData): {
	languageReports: LanguageReports;
	root?: Root;
} {
	const root = parse(sourceText, {
		throwOnParseErrors: false,
		uniqueKeys: false,
	});
	const languageReports = omitDerailedStreamErrors(root).map(
		({ code, message, position: { end, start } }) => ({
			code,
			kind: "syntax" as const,
			range: { begin: start.offset, end: end.offset },
			source: "yaml",
			text: message,
		}),
	);

	if (root.children.length) {
		return { languageReports, root };
	}

	// yaml-unist-parser gives an empty root both when it can't build a tree and for blank source text.
	if (languageReports.length) {
		return { languageReports };
	}

	assert(
		!sourceText.trim(),
		`yaml-unist-parser built no tree for ${filePath}, which has no YAML errors`,
	);

	return { languageReports, root };
}

/**
 * After a token it can't place, yaml's parser reports every later token in that document as a stream error.
 * Keeps only the first stream error in each document, since the rest follow from it.
 */
function omitDerailedStreamErrors(root: Root): YAMLSyntaxError[] {
	const documentStarts = root.children.map(
		(document) => document.position.start.offset,
	);
	const errors: YAMLSyntaxError[] = [];
	let previousStreamError: number | undefined;

	for (const error of root.errors) {
		// yaml gives these the same code as other unexpected tokens, so only the message tells them apart.
		if (!/ token in YAML stream(?::|$)/.test(error.message)) {
			errors.push(error);
			continue;
		}

		const offset = error.position.start.offset;
		const previousOffset = previousStreamError;
		previousStreamError = offset;

		if (
			previousOffset === undefined ||
			documentStarts.some((start) => start > previousOffset && start <= offset)
		) {
			errors.push(error);
		}
	}

	return errors;
}
