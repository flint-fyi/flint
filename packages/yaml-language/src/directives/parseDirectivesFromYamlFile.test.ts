import { describe, expect, it } from "vitest";
import { parse } from "yaml-unist-parser";

import { parseDirectivesFromYamlFile } from "./parseDirectivesFromYamlFile.ts";

describe(parseDirectivesFromYamlFile, () => {
	it("returns a directive that follows a regular comment", () => {
		const sourceText =
			"# A regular comment.\n# flint-disable-next-line yaml/emptyMappingValues\nfirst:\n";

		const actual = parseDirectivesFromYamlFile(parse(sourceText), sourceText);

		expect(actual.directives).toMatchObject([
			{
				selections: ["yaml/emptyMappingValues"],
				type: "disable-next-line",
			},
		]);
	});

	it("counts a lone carriage return as a line break like reports do", () => {
		const sourceText = "# note\rmore\n# flint-disable-next-line a/b\na: 1\n";

		const actual = parseDirectivesFromYamlFile(parse(sourceText), sourceText);

		expect(actual.directives).toMatchObject([
			{ range: { begin: { column: 0, line: 2 }, end: { line: 2 } } },
		]);
	});

	it.each([
		["a comment", "# note\n# flint-disable-file a/b\na: 1\n"],
		["a shebang", "#!/usr/bin/env tool\n# flint-disable-file a/b\na: 1\n"],
		["a document start marker", "---\n# flint-disable-file a/b\na: 1\n"],
		[
			"a YAML version directive",
			"%YAML 1.2\n# flint-disable-file a/b\n---\na: 1\n",
		],
		["an empty document", "---\n# note\n---\n# flint-disable-file a/b\na: 1\n"],
		["only comments in the file", "# note\n# flint-disable-file a/b\n"],
	])("does not report a file directive that follows %s", (_, sourceText) => {
		const actual = parseDirectivesFromYamlFile(parse(sourceText), sourceText);

		expect(actual).toMatchObject({
			directives: [{ selections: ["a/b"], type: "disable-file" }],
			reports: [],
		});
	});

	it.each([
		["a mapping", "# note\na: 1\n# flint-disable-file a/b\n"],
		["a sequence indicator", "- # flint-disable-file a/b\n  a\n"],
		["an anchor", "&anchor\n# flint-disable-file a/b\na: 1\n"],
		["a tag", "!!map\n# flint-disable-file a/b\na: 1\n"],
		["a previous document", "a: 1\n---\n# flint-disable-file a/b\nb: 1\n"],
	])("reports a file directive that follows %s", (_, sourceText) => {
		const actual = parseDirectivesFromYamlFile(parse(sourceText), sourceText);

		expect(actual).toMatchObject({
			directives: [{ selections: ["a/b"], type: "disable-file" }],
			reports: [{ about: { id: "commentDirectiveFileAfterContent" } }],
		});
	});

	it("reports a directive without a selection", () => {
		const sourceText = "# flint-disable-file\na: 1\n";

		const actual = parseDirectivesFromYamlFile(parse(sourceText), sourceText);

		expect(actual).toMatchObject({
			directives: [],
			reports: [{ about: { id: "commentDirectiveNoSelection" } }],
		});
	});
});
