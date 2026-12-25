import { visit } from "unist-util-visit";
import { parse, YAMLSyntaxError, type Root } from "yaml-unist-parser";

import {
	createLanguage,
	runFileVisitorSubscriptions,
	type FileAboutData,
	type Language,
	type LanguageReports,
} from "@flint.fyi/core";

import { createYamlDisableDirectiveChanges } from "./directives/createYamlDisableDirectiveChanges.ts";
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
		createDisableDirectiveChanges: createYamlDisableDirectiveChanges,
		createFileFactory: () => {
			return {
				createFile: (data) => {
					const { languageReports, root } = parseYaml(data);

					return {
						...parseDirectivesFromYamlFile(root, data.sourceText),
						about: data,
						getLanguageReports: () => languageReports,
						runFileVisitors: ({ enter, exit }) => {
							if (languageReports.length) {
								return;
							}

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
	root: Root;
} {
	try {
		return { languageReports: [], root: parse(sourceText) };
	} catch (error) {
		if (!(error instanceof YAMLSyntaxError)) {
			throw error;
		}

		const { end, start } = error.position;
		return {
			languageReports: [
				{
					kind: "syntax",
					range: { begin: start.offset, end: end.offset },
					source: "yaml",
					text: `${filePath}:${start.line}:${start.column} - ${error.message}`,
				},
			],
			// yaml-unist-parser throws on parse errors, so rules don't visit this placeholder.
			root: parse(""),
		};
	}
}
