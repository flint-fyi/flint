import { visit } from "unist-util-visit";
import { parse, type Root } from "yaml-unist-parser";

import {
	createLanguage,
	groupFileVisitors,
	runFileVisitorSubscriptions,
	type Language,
} from "@flint.fyi/core";

import { parseDirectivesFromYamlFile } from "./directives/parseDirectivesFromYamlFile.ts";
import type { YamlNodesByName, YamlNodeVisitors } from "./nodes.ts";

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
					const root = parse(data.sourceText);

					return {
						...parseDirectivesFromYamlFile(root, data.sourceText),
						about: data,
						runFileVisitors: (fileVisitors) => {
							const { enter, exit } = groupFileVisitors<
								YamlNodesByName,
								YamlFileServices
							>(fileVisitors);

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
