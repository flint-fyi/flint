import {
	parse,
	traverse,
	type AnyNode,
	type DocumentNode,
	type Node,
} from "@humanwhocodes/momoa";

import {
	createLanguage,
	groupFileVisitors,
	runFileVisitorSubscriptions,
	type FileAboutData,
	type Language,
	type LanguageReports,
} from "@flint.fyi/core";

import type { JsonNodesByName, JsonNodeVisitors } from "./nodes.ts";

export interface JsonFileServices {
	filePathAbsolute: string;
	root: DocumentNode;
	sourceText: string;
}

export const jsonLanguage: Language<JsonNodeVisitors, JsonFileServices> =
	createLanguage({
		about: {
			name: "JSON",
		},
		createFileFactory: () => {
			return {
				createFile: (data) => {
					const { languageReports, root } = parseJson(data);

					return {
						about: data,
						getLanguageReports: () => languageReports,
						runFileVisitors: (fileVisitors) => {
							if (languageReports.length) {
								return;
							}

							const { enter, exit } = groupFileVisitors<
								JsonNodesByName,
								JsonFileServices
							>(fileVisitors);

							traverse(root, {
								...(enter && {
									enter: (node: Node) => {
										// momoa's traverse types nodes as its base Node, but only visits AnyNode members.
										runFileVisitorSubscriptions(enter, node as AnyNode);
									},
								}),
								...(exit && {
									exit: (node: Node) => {
										// momoa's traverse types nodes as its base Node, but only visits AnyNode members.
										runFileVisitorSubscriptions(exit, node as AnyNode);
									},
								}),
							});
						},
						services: {
							filePathAbsolute: data.filePathAbsolute,
							root,
							sourceText: data.sourceText,
						},
					};
				},
			};
		},
	});

function isMomoaError(
	error: unknown,
): error is Error & { column: number; line: number; offset: number } {
	return error instanceof Error && "offset" in error && "line" in error;
}

function parseJson({ sourceText }: FileAboutData): {
	languageReports: LanguageReports;
	root: DocumentNode;
} {
	try {
		return {
			languageReports: [],
			root: parse(sourceText, { mode: "json", ranges: true }),
		};
	} catch (error) {
		if (!isMomoaError(error)) {
			throw error;
		}

		return {
			languageReports: [
				{
					kind: "syntax",
					range: {
						begin: error.offset,
						end: /[^\n\r]/.test(sourceText.charAt(error.offset))
							? error.offset + 1
							: error.offset,
					},
					source: "json",
					// momoa appends the location, which presenters format themselves.
					text: error.message.slice(
						0,
						-` (${error.line}:${error.column})`.length,
					),
				},
			],
			// momoa can't recover from parse errors, so rules don't visit this placeholder.
			root: parse("null", { mode: "json", ranges: true }),
		};
	}
}
