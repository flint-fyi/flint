import { createVFSLinterHost, formatReport, runConfig } from "@flint.fyi/core";

import { getPlaygroundFilePluginIds } from "./getPlaygroundFilePluginIds.ts";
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
	PlaygroundPluginId,
	PlaygroundReport,
} from "./types.ts";

const playgroundDirectory = "/playground";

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
	const fileNamesByPluginId = new Map<PlaygroundPluginId, string[]>();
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

		if (!("ast" in parsedFile)) {
			continue;
		}

		for (const pluginId of getPlaygroundFilePluginIds(file.name)) {
			fileNamesByPluginId.set(pluginId, [
				...(fileNamesByPluginId.get(pluginId) ?? []),
				file.name,
			]);
		}
	}

	if (fileNamesByPluginId.has("ts")) {
		for (const [filePath, text] of await loadTypeScriptFiles(
			playgroundDirectory,
		)) {
			host.vfsUpsertFile(filePath, text);
		}
	}

	onReady?.();

	const results = fileNamesByPluginId.size
		? await runConfig(
				{
					filePath: `${playgroundDirectory}/flint.config.ts`,
					use: [...fileNamesByPluginId].map(([pluginId, fileNames]) => ({
						files: fileNames,
						rules: getPlaygroundRules(
							playgroundPlugins[pluginId],
							config[pluginId],
						),
					})),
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
