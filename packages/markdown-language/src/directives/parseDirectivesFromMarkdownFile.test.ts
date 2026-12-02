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

		expect(actual.directives).toEqual([
			expect.objectContaining({
				selections: ["md/headingIncrements"],
				type: "disable-next-line",
			}),
		]);
	});
});
