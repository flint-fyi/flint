import { describe, expect, it } from "vitest";

import { getPlaygroundFileType } from "./fileTypes.ts";

describe(getPlaygroundFileType, () => {
	it.each([
		["styles.css", "cssIcon", "CSS"],
		["data.json", "jsonIcon", "JSON"],
		["data.yaml", "yamlIcon", "YAML"],
		["data.yml", "yamlIcon", "YAML"],
	])("returns the type of %s", (fileName, icon, name) => {
		const fileType = getPlaygroundFileType(fileName);

		expect(fileType).toMatchObject({ icon, name });
		expect(fileType?.editorSupport()).toBeDefined();
	});

	it("returns a TypeScript type with editor support for a TypeScript file", () => {
		const fileType = getPlaygroundFileType("index.ts");

		expect(fileType?.name).toBe("TypeScript");
		expect(fileType?.editorSupport()).toBeDefined();
	});

	it("returns undefined for a file the playground doesn't support", () => {
		expect(getPlaygroundFileType("notes.md")).toBeUndefined();
	});
});
