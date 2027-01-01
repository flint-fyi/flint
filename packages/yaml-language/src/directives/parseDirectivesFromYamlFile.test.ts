import { describe, expect, it } from "vitest";
import { parse } from "yaml-unist-parser";

import { createReportSnapshot } from "@flint.fyi/rule-tester";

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

	it("reports a file directive that follows a sequence indicator", () => {
		const sourceText = "- # flint-disable-file a/b\n  a\n";

		const actual = parseDirectivesFromYamlFile(parse(sourceText), sourceText);

		expect(actual.directives).toMatchObject([
			{ selections: ["a/b"], type: "disable-file" },
		]);
		expect(createReportSnapshot(sourceText, actual.reports))
			.toMatchInlineSnapshot(`
			- # flint-disable-file a/b
			  ~~~~~~~~~~~~~~~~~~~~~~~~
			  A "flint-disable-file" comment directive must come before any non-comment contents.
			  a
		`);
	});

	it("reports a directive without a selection", () => {
		const sourceText = "# flint-disable-file\na: 1\n";

		const actual = parseDirectivesFromYamlFile(parse(sourceText), sourceText);

		expect(actual.directives).toEqual([]);
		expect(createReportSnapshot(sourceText, actual.reports))
			.toMatchInlineSnapshot(`
			# flint-disable-file
			~~~~~~~~~~~~~~~~~~~~
			Comment directive "disable-file" needs to select rule(s).
			a: 1
		`);
	});
});
