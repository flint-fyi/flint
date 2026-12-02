import { describe, expect, it } from "vitest";
import { parse } from "yaml-unist-parser";

import { parseDirectivesFromYamlFile } from "./parseDirectivesFromYamlFile.ts";

describe(parseDirectivesFromYamlFile, () => {
	it("returns a directive that follows a regular comment", () => {
		const sourceText =
			"# A regular comment.\n# flint-disable-next-line yaml/emptyMappingValues\nfirst:\n";

		const actual = parseDirectivesFromYamlFile(parse(sourceText), sourceText);

		expect(actual.directives).toEqual([
			expect.objectContaining({
				selections: ["yaml/emptyMappingValues"],
				type: "disable-next-line",
			}),
		]);
	});
});
