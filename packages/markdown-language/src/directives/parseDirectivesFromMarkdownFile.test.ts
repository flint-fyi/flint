import { markdownToMdast } from "satteri";
import { describe, expect, it } from "vitest";

import { parseDirectivesFromMarkdownFile } from "./parseDirectivesFromMarkdownFile.ts";

describe(parseDirectivesFromMarkdownFile, () => {
	it("returns a directive that follows a regular comment in the same HTML node", () => {
		const sourceText =
			"<!-- A regular comment. --><!-- flint-disable-next-line md/headingIncrements -->\n# Title\n";

		const actual = parseDirectivesFromMarkdownFile(
			markdownToMdast(sourceText),
			sourceText,
		);

		expect(actual.directives).toMatchObject([
			{
				selections: ["md/headingIncrements"],
				type: "disable-next-line",
			},
		]);
	});

	it.each([
		[
			"a comment",
			"<!-- note -->\n\n<!-- flint-disable-file a/b -->\n\n# Title\n",
		],
		[
			"a comment on the previous line",
			"<!-- note -->\n<!-- flint-disable-file a/b -->\n# Title\n",
		],
		[
			"a multiline comment",
			"<!--\nnote\n\nnote\n-->\n\n<!-- flint-disable-file a/b -->\n\n# Title\n",
		],
		[
			"YAML front matter",
			"---\ntitle: a\n---\n\n<!-- flint-disable-file a/b -->\n\n# Title\n",
		],
		[
			"TOML front matter",
			'+++\ntitle = "a"\n+++\n\n<!-- flint-disable-file a/b -->\n\n# Title\n',
		],
		[
			"only comments in the file",
			"<!-- note -->\n\n<!-- flint-disable-file a/b -->\n",
		],
		[
			"a comment and precedes HTML on the same line",
			"<!-- note -->\n\n<!-- flint-disable-file a/b --><br>\n\n# Title\n",
		],
	])("does not report a file directive that follows %s", (_, sourceText) => {
		const actual = parseDirectivesFromMarkdownFile(
			markdownToMdast(sourceText),
			sourceText,
		);

		expect(actual).toMatchObject({
			directives: [{ selections: ["a/b"], type: "disable-file" }],
			reports: [],
		});
	});

	it.each([
		[
			"a heading",
			"<!-- note -->\n\n# Title\n\n<!-- flint-disable-file a/b -->\n",
		],
		[
			"text in the same paragraph",
			"<!-- note -->\n\ntext <!-- flint-disable-file a/b -->\n",
		],
		["HTML", "<br>\n\n<!-- flint-disable-file a/b -->\n"],
		[
			"a comment and HTML on the same line",
			"<!-- note --><br>\n\n<!-- flint-disable-file a/b -->\n",
		],
		[
			"HTML in the same node",
			"<div>\n<!-- flint-disable-file a/b -->\n</div>\n",
		],
		["HTML on the same line", "<div><!-- flint-disable-file a/b --></div>\n"],
		[
			"a comment and then HTML in the same node",
			"<!-- note -->\n\n<div>\n<!-- flint-disable-file a/b -->\n</div>\n",
		],
	])("reports a file directive that follows %s", (_, sourceText) => {
		const actual = parseDirectivesFromMarkdownFile(
			markdownToMdast(sourceText),
			sourceText,
		);

		expect(actual).toMatchObject({
			directives: [{ selections: ["a/b"], type: "disable-file" }],
			reports: [{ about: { id: "commentDirectiveFileAfterContent" } }],
		});
	});

	it("reports a directive without a selection", () => {
		const sourceText = "<!-- flint-disable-file -->\n\n# Title\n";

		const actual = parseDirectivesFromMarkdownFile(
			markdownToMdast(sourceText),
			sourceText,
		);

		expect(actual).toMatchObject({
			directives: [],
			reports: [{ about: { id: "commentDirectiveNoSelection" } }],
		});
	});
});
