import {
	applyChangesToText,
	createVFSLinterHost,
	runConfig,
} from "@flint.fyi/core";

import { getPlaygroundFilePluginIds } from "./getPlaygroundFilePluginIds.ts";
import { getPlaygroundParser } from "./getPlaygroundParser.ts";
import { getPlaygroundReport } from "./getPlaygroundReport.ts";
import { getPlaygroundRules } from "./getPlaygroundRules.ts";
import { loadTypeScriptFiles } from "./loadTypeScriptFiles.ts";
import {
	parsePlaygroundFile,
	type PlaygroundParsedFile,
} from "./parsePlaygroundFile.ts";
import { defaultPlaygroundConfig } from "./playgroundConfig.ts";
import { playgroundPluginLoaders } from "./playgroundPlugins.ts";
import type {
	PlaygroundConfig,
	PlaygroundFile,
	PlaygroundFileResult,
	PlaygroundPluginId,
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

	const use = await Promise.all(
		[...fileNamesByPluginId].map(async ([pluginId, fileNames]) => ({
			files: fileNames,
			rules: getPlaygroundRules(
				await playgroundPluginLoaders[pluginId](),
				config[pluginId],
			),
		})),
	);

	onReady?.();

	const results = use.length
		? await runConfig(
				{ filePath: `${playgroundDirectory}/flint.config.ts`, use },
				host,
				{ ignoreCache: true, skipCacheWrite: true },
			)
		: undefined;

	return Object.fromEntries(
		files.flatMap((file): [string, PlaygroundFileResult][] => {
			const parsedFile = parsedFiles.get(file.name);
			if (!parsedFile) {
				return [];
			}

			if ("syntaxReport" in parsedFile) {
				return [[file.name, { reports: [parsedFile.syntaxReport] }]];
			}

			const fileResults = results?.allFileResults.get(
				`${playgroundDirectory}/${file.name}`,
			);
			const fixes = (fileResults?.reports ?? []).flatMap((report) =>
				report.fix ? [report.fix] : [],
			);

			return [
				[
					file.name,
					{
						ast: parsedFile.ast,
						...(fixes.length && {
							fixedCode: applyChangesToText(fixes, file.code),
						}),
						reports: [
							...(fileResults?.reports ?? []).map(getPlaygroundReport),
							...(parsedFile.convertLanguageReport
								? (fileResults?.languageReports ?? []).map(
										parsedFile.convertLanguageReport,
									)
								: []),
						].toSorted((a, b) => a.begin - b.begin || a.id.localeCompare(b.id)),
					},
				],
			];
		}),
	);
}
