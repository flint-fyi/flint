import { visit } from "unist-util-visit";
import {
	parse,
	YAMLSyntaxError,
	type Node,
	type Root,
} from "yaml-unist-parser";

import {
	createLanguage,
	groupFileVisitors,
	runFileVisitorSubscriptions,
	type FileAboutData,
	type Language,
	type LanguageReports,
} from "@flint.fyi/core";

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

					return {
						...parseDirectivesFromYamlFile(root, data.sourceText),
						about: data,
						languageReports,
						services: {
							filePath: data.filePath,
							root,
							sourceText: data.sourceText,
						},
					};
				},
			};
		},
		runFileVisitors: (file, fileVisitors) => {
			if (file.languageReports?.length) {
				return;
			}

			const { enter, exit } = groupFileVisitors<Node, YamlFileServices>(
				fileVisitors,
			);

			visit(file.services.root, {
				enter(node) {
					const entering = enter?.get(node.type);
					if (entering !== undefined) {
						runFileVisitorSubscriptions(entering, node);
					}
				},
				exit(node) {
					const exiting = exit?.get(node.type);
					if (exiting !== undefined) {
						runFileVisitorSubscriptions(exiting, node);
					}
				},
			});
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
