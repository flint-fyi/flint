import { parse, toPlainObject } from "css-tree";

import type { PlaygroundParsedFile } from "./parsePlaygroundFile.ts";
import { serializeSyntaxTree } from "./serializeSyntaxTree.ts";

/**
 * Parses CSS the way Flint's CSS language does.
 * That parser recovers from syntax errors, so this never reports one.
 */
export function parseCssFile(code: string): PlaygroundParsedFile {
	return {
		ast: serializeSyntaxTree(
			toPlainObject(
				parse(code, {
					parseRulePrelude: true,
					parseValue: true,
					positions: true,
				}),
			),
		),
	};
}
