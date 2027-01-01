import { parse, walk, type CssNode } from "@eslint/css-tree";

import {
	createLanguage,
	runFileVisitorSubscriptions,
	type Language,
} from "@flint.fyi/core";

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
					const root = parse(data.sourceText, {
						filename: data.filePath,
						parseRulePrelude: true,
						parseValue: true,
						positions: true,
					});

					return {
						about: data,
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
