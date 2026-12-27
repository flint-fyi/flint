import { getPlaygroundParser } from "./getPlaygroundParser.ts";
import type { PlaygroundParser, PlaygroundPluginId } from "./types.ts";

const jsxFilePattern = /\.[jt]sx$/;

const pluginIdsByParser: Record<
	PlaygroundParser,
	(fileName: string) => PlaygroundPluginId[]
> = {
	css: () => ["css"],
	json: (fileName) =>
		fileName === "package.json" ? ["json", "package-json"] : ["json"],
	typescript: (fileName) => [
		"ts",
		...(jsxFilePattern.test(fileName) ? (["jsx"] as const) : []),
		"browser",
		"node",
	],
	yaml: () => ["yaml"],
};

/**
 * Lists the plugins whose rules run on a file, which is none for a file the playground can't lint.
 * These match the files each plugin is documented to lint.
 */
export function getPlaygroundFilePluginIds(
	fileName: string,
): PlaygroundPluginId[] {
	const parser = getPlaygroundParser(fileName);

	return parser ? pluginIdsByParser[parser](fileName) : [];
}
