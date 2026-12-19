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
					const parsed = parseJson(data);
					if (parsed.languageReports) {
						return {
							about: data,
							getLanguageReports: () => parsed.languageReports,
						};
					}

					const { root } = parsed;

					return {
						about: data,
						runFileVisitors: (fileVisitors) => {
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

interface JsonParseFailure {
	languageReports: LanguageReports;
	root?: never;
}

type JsonParseResult = JsonParseFailure | JsonParseSuccess;

interface JsonParseSuccess {
	languageReports?: never;
	root: DocumentNode;
}

function isMomoaError(
	error: unknown,
): error is Error & { column: number; line: number; offset: number } {
	return error instanceof Error && "offset" in error && "line" in error;
}

function parseJson({ filePath, sourceText }: FileAboutData): JsonParseResult {
	try {
		return { root: parse(sourceText, { mode: "json", ranges: true }) };
	} catch (error) {
		if (!isMomoaError(error)) {
			throw error;
		}

		return {
			languageReports: [
				{
					kind: "syntax",
					range: { begin: error.offset, end: error.offset },
					source: "json",
					text: `${filePath}:${error.line}:${error.column} - ${error.message}`,
				},
			],
		};
	}
}
