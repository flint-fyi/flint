import { getPlaygroundParser } from "./getPlaygroundParser.ts";
import type { PlaygroundPluginId } from "./types.ts";

const jsxFilePattern = /\.[jt]sx$/;

/**
 * Lists the plugins whose rules run on a file, which is none for a file the playground can't lint.
 */
export function getPlaygroundFilePluginIds(
	fileName: string,
): PlaygroundPluginId[] {
	const parser = getPlaygroundParser(fileName);
	if (!parser) {
		return [];
	}

	if (parser === "json") {
		return ["json"];
	}

	return jsxFilePattern.test(fileName) ? ["ts", "jsx"] : ["ts"];
}
