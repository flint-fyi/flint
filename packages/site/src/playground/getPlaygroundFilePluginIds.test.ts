import { describe, expect, it } from "vitest";

import { getPlaygroundFilePluginIds } from "./getPlaygroundFilePluginIds.ts";

describe(getPlaygroundFilePluginIds, () => {
	it.each([
		["config.json", ["json"]],
		["package.json", ["json", "package-json"]],
		["index.ts", ["ts", "browser", "node"]],
		["index.mjs", ["ts", "browser", "node"]],
		["image.tsx", ["ts", "jsx", "browser", "node"]],
		["image.jsx", ["ts", "jsx", "browser", "node"]],
		["styles.css", ["css"]],
		["workflow.yml", ["yaml"]],
		["workflow.yaml", ["yaml"]],
		["notes.md", []],
	])("lists the plugins for %s", (fileName, pluginIds) => {
		expect(getPlaygroundFilePluginIds(fileName)).toEqual(pluginIds);
	});
});
