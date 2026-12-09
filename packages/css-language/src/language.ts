import { parse, walk, type CssNode } from "css-tree";

import {
	createLanguage,
	groupFileVisitors,
	runFileVisitorSubscriptions,
	type Language,
	type LanguageReports,
} from "@flint.fyi/core";

import type { CssNodesByName, CssNodeVisitors } from "./nodes.ts";

export interface CssFileServices {
	root: CssNode;
	sourceText: string;
}

export const cssLanguage: Language<CssNodeVisitors, CssFileServices> =
	createLanguage({
		about: {
			name: "CSS",
		},
		createFileFactory: () => {
			return {
				createFile: (data) => {
					const languageReports: LanguageReports = [];
					const root = parse(data.sourceText, {
						filename: data.filePath,
						onParseError: (error, fallbackNode) => {
							languageReports.push({
								kind: "syntax",
								range: {
									begin: error.offset,
									end: Math.max(
										error.offset,
										fallbackNode.loc?.end.offset ?? error.offset,
									),
								},
								source: "css",
								text: `${data.filePath}:${error.line}:${error.column} - ${error.message}`,
							});
						},
						parseRulePrelude: true,
						parseValue: true,
						positions: true,
					});

					return {
						about: data,
						getLanguageReports: () => languageReports,
						runFileVisitors: (fileVisitors) => {
							const { enter, exit } = groupFileVisitors<
								CssNodesByName,
								CssFileServices
							>(fileVisitors);

							walk(root, {
								...(enter && {
									enter: (node: CssNode) => {
										runFileVisitorSubscriptions(enter, node);
									},
								}),
								...(exit && {
									leave: (node: CssNode) => {
										runFileVisitorSubscriptions(exit, node);
									},
								}),
							});
						},
						services: { root, sourceText: data.sourceText },
					};
				},
			};
		},
	});
