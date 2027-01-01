import type { LanguageReport } from "@flint.fyi/core";

import { parseCssFile } from "./parseCssFile.ts";
import { parseJsonFile } from "./parseJsonFile.ts";
import { parseTypeScriptFile } from "./parseTypeScriptFile.ts";
import { parseYamlFile } from "./parseYamlFile.ts";
import type {
	PlaygroundAstNode,
	PlaygroundParser,
	PlaygroundReport,
} from "./types.ts";

export type PlaygroundParsedFile =
	| {
			ast: PlaygroundAstNode;
			convertLanguageReport?: (report: LanguageReport) => PlaygroundReport;
	  }
	| { syntaxReport: PlaygroundReport };

const parsers: Record<
	PlaygroundParser,
	(code: string, filePath: string) => PlaygroundParsedFile
> = {
	css: parseCssFile,
	json: parseJsonFile,
	typescript: parseTypeScriptFile,
	yaml: parseYamlFile,
};

export function parsePlaygroundFile(
	code: string,
	filePath: string,
	parser: PlaygroundParser,
): PlaygroundParsedFile {
	return parsers[parser](code, filePath);
}
