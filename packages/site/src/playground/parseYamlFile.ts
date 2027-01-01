import { parse, YAMLSyntaxError } from "yaml-unist-parser";

import type { PlaygroundParsedFile } from "./parsePlaygroundFile.ts";
import { serializeSyntaxTree } from "./serializeSyntaxTree.ts";

export function parseYamlFile(code: string): PlaygroundParsedFile {
	try {
		return { ast: serializeSyntaxTree(parse(code)) };
	} catch (error) {
		if (!(error instanceof YAMLSyntaxError)) {
			throw error;
		}

		const { end, start } = error.position;

		return {
			syntaxReport: {
				begin: start.offset,
				column: start.column - 1,
				end: end.offset,
				id: "SyntaxError",
				line: start.line - 1,
				message: error.message,
				source: "language",
			},
		};
	}
}
