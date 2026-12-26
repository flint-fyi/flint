import { describe, expect, it } from "vitest";

import { getPlaygroundFilePluginIds } from "./getPlaygroundFilePluginIds.ts";

describe(getPlaygroundFilePluginIds, () => {
	it.each([
		["config.json", ["json"]],
		["index.ts", ["ts"]],
		["index.mjs", ["ts"]],
		["image.tsx", ["ts", "jsx"]],
		["image.jsx", ["ts", "jsx"]],
		["notes.md", []],
	])("lists the plugins for %s", (fileName, pluginIds) => {
		expect(getPlaygroundFilePluginIds(fileName)).toEqual(pluginIds);
	});
});
