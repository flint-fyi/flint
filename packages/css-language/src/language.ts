import { List, parse, walk, type CssNode } from "css-tree";

import {
	createLanguage,
	runFileVisitorSubscriptions,
	type Language,
	type LanguageReports,
} from "@flint.fyi/core";
import { nullThrows } from "@flint.fyi/utils";

import type { CssNodeVisitors } from "./nodes.ts";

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
						onParseError: (
							error,
							// @types/css-tree omits the list and null fallbacks.
							fallback: CssNode | List<CssNode> | null,
						) => {
							// css-tree has no fallback when it's about to try another grammar.
							if (!fallback) {
								return;
							}

							const fallbackNode =
								fallback instanceof List ? fallback.first : fallback;

							languageReports.push({
								kind: "syntax",
								range: {
									begin: error.offset,
									end: Math.max(
										error.offset,
										nullThrows(
											fallbackNode?.loc,
											"Fallback node is expected to have a location when parsing with positions",
										).end.offset,
									),
								},
								source: "css",
								text: error.message,
							});
						},
						parseRulePrelude: true,
						parseValue: true,
						positions: true,
					});

					return {
						about: data,
						getLanguageReports: () => languageReports,
						runFileVisitors: ({ enter, exit }) => {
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
