import { createVFSLinterHost, formatReport, runConfig } from "@flint.fyi/core";

import { getPlaygroundParser } from "./getPlaygroundParser.ts";
import { getPlaygroundRules } from "./getPlaygroundRules.ts";
import { loadTypeScriptFiles } from "./loadTypeScriptFiles.ts";
import {
	parsePlaygroundFile,
	type PlaygroundParsedFile,
} from "./parsePlaygroundFile.ts";
import { defaultPlaygroundConfig } from "./playgroundConfig.ts";
import { playgroundPlugins } from "./playgroundPlugins.ts";
import type {
	PlaygroundConfig,
	PlaygroundFile,
	PlaygroundFileResult,
	PlaygroundParser,
	PlaygroundPluginId,
	PlaygroundReport,
} from "./types.ts";

const jsxFilePattern = /\.[jt]sx$/;
const playgroundDirectory = "/playground";

const parserPluginIds: Record<PlaygroundParser, PlaygroundPluginId> = {
	json: "json",
	typescript: "ts",
};

/**
 * Lints files together in a virtual file system, so they can import each other.
 * Calls `onReady` once any lib files have loaded, just before linting starts.
 */
export async function lintPlaygroundFiles(
	files: readonly PlaygroundFile[],
	config: PlaygroundConfig = defaultPlaygroundConfig,
	onReady?: () => void,
): Promise<Record<string, PlaygroundFileResult>> {
	const host = createVFSLinterHost({
		caseSensitive: true,
		cwd: playgroundDirectory,
	});
	const fileNamesByParser = new Map<PlaygroundParser, string[]>();
	const parsedFiles = new Map<string, PlaygroundParsedFile>();

	for (const file of files) {
		const parser = getPlaygroundParser(file.name);
		if (!parser) {
			continue;
		}

		const filePath = `${playgroundDirectory}/${file.name}`;
		const parsedFile = parsePlaygroundFile(file.code, filePath, parser);

		host.vfsUpsertFile(filePath, file.code);
		parsedFiles.set(file.name, parsedFile);

		if ("ast" in parsedFile) {
			fileNamesByParser.set(parser, [
				...(fileNamesByParser.get(parser) ?? []),
				file.name,
			]);
		}
	}

	if (fileNamesByParser.has("typescript")) {
		for (const [filePath, text] of await loadTypeScriptFiles(
			playgroundDirectory,
		)) {
			host.vfsUpsertFile(filePath, text);
		}
	}

	onReady?.();

	const results = fileNamesByParser.size
		? await runConfig(
				{
					filePath: `${playgroundDirectory}/flint.config.ts`,
					use: [
						...[...fileNamesByParser].map(([parser, fileNames]) => ({
							files: fileNames,
							rules: getPlaygroundRules(
								playgroundPlugins[parserPluginIds[parser]],
								config[parserPluginIds[parser]],
							),
						})),
						{
							files: (fileNamesByParser.get("typescript") ?? []).filter(
								(fileName) => jsxFilePattern.test(fileName),
							),
							rules: getPlaygroundRules(playgroundPlugins.jsx, config.jsx),
						},
					].filter((definition) => definition.files.length),
				},
				host,
				{ ignoreCache: true, skipCacheWrite: true },
			)
		: undefined;

	return Object.fromEntries(
		[...parsedFiles].map(
			([fileName, parsedFile]): [string, PlaygroundFileResult] => {
				if ("syntaxReport" in parsedFile) {
					return [fileName, { reports: [parsedFile.syntaxReport] }];
				}

				const fileResults = results?.allFileResults.get(
					`${playgroundDirectory}/${fileName}`,
				);
				const reports = [
					...(fileResults?.reports ?? []).map((report): PlaygroundReport => ({
						begin: report.range.begin.raw,
						column: report.range.begin.column,
						end: report.range.end.raw,
						id: report.about.id,
						line: report.range.begin.line,
						message: formatReport(report.data, report.message.primary),
						source: "flint",
						...(report.about.url && { url: report.about.url }),
					})),
					...(parsedFile.convertLanguageReport
						? (fileResults?.languageReports ?? []).map(
								parsedFile.convertLanguageReport,
							)
						: []),
				];

				return [
					fileName,
					{
						ast: parsedFile.ast,
						reports: reports.toSorted(
							(a, b) => a.begin - b.begin || a.id.localeCompare(b.id),
						),
					},
				];
			},
		),
	);
}
