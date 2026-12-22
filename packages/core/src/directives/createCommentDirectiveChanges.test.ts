import { describe, expect, it, vi } from "vitest";

import { applyChangesToText } from "../changing/applyChangesToText.ts";
import {
	createCommentDirectiveChanges,
	type CommentDirectiveSyntax,
} from "./createCommentDirectiveChanges.ts";

const hashSyntax: CommentDirectiveSyntax = {
	begin: "#",
	getCommentOffsets: (sourceText) => getOffsetsOf(/#/g, sourceText),
};

const blockSyntax: CommentDirectiveSyntax = {
	begin: "<!--",
	end: "-->",
	getCommentOffsets: (sourceText) => getOffsetsOf(/<!--/g, sourceText),
};

function applyDirectives(
	sourceText: string,
	line: number,
	syntax: CommentDirectiveSyntax,
): { file?: string; nextLine?: string } {
	const { file, nextLine } = createCommentDirectiveChanges(
		{ filePath: "file.txt", line, selection: "plugin/rule", sourceText },
		syntax,
	);

	return {
		...(file && { file: applyChangesToText([[file]], sourceText) }),
		...(nextLine && { nextLine: applyChangesToText([[nextLine]], sourceText) }),
	};
}

function getOffsetsOf(pattern: RegExp, sourceText: string): Set<number> {
	return new Set(
		Array.from(sourceText.matchAll(pattern), (match) => match.index),
	);
}

describe(createCommentDirectiveChanges, () => {
	it("inserts a next-line directive with the indentation of its line", () => {
		expect(applyDirectives("first\n\t  second\n", 1, hashSyntax)).toEqual({
			file: "# flint-disable-file plugin/rule\nfirst\n\t  second\n",
			nextLine:
				"first\n\t  # flint-disable-next-line plugin/rule\n\t  second\n",
		});
	});

	it("keeps Windows line breaks", () => {
		expect(applyDirectives("first\r\nsecond\r\n", 1, hashSyntax)).toEqual({
			file: "# flint-disable-file plugin/rule\r\nfirst\r\nsecond\r\n",
			nextLine: "first\r\n# flint-disable-next-line plugin/rule\r\nsecond\r\n",
		});
	});

	it("ends comments for a syntax with an end", () => {
		expect(applyDirectives("first\n", 0, blockSyntax)).toEqual({
			file: "<!-- flint-disable-file plugin/rule -->\nfirst\n",
			nextLine: "<!-- flint-disable-next-line plugin/rule -->\nfirst\n",
		});
	});

	it.each([
		[
			"a line comment",
			hashSyntax,
			"\t# flint-disable-next-line other/rule\n\tcontent\n",
			"\t# flint-disable-next-line other/rule plugin/rule\n\tcontent\n",
		],
		[
			"a line comment without a space",
			hashSyntax,
			"#flint-disable-next-line other/rule\ncontent\n",
			"#flint-disable-next-line other/rule plugin/rule\ncontent\n",
		],
		[
			"a line comment with trailing whitespace",
			hashSyntax,
			"# flint-disable-next-line other/rule  \r\ncontent\r\n",
			"# flint-disable-next-line other/rule plugin/rule  \r\ncontent\r\n",
		],
		[
			"a comment with an end",
			blockSyntax,
			"<!-- flint-disable-next-line other/rule -->\ncontent\n",
			"<!-- flint-disable-next-line other/rule plugin/rule -->\ncontent\n",
		],
		[
			"a comment with an end but no spaces",
			blockSyntax,
			"<!--flint-disable-next-line other/rule-->\ncontent\n",
			"<!--flint-disable-next-line other/rule plugin/rule-->\ncontent\n",
		],
		[
			"a comment followed by another comment",
			blockSyntax,
			"<!-- flint-disable-next-line other/rule --> <!-- note -->\ncontent\n",
			"<!-- flint-disable-next-line other/rule plugin/rule --> <!-- note -->\ncontent\n",
		],
	])(
		"adds the selection to an existing next-line directive in %s",
		(_name, syntax, sourceText, expected) => {
			expect(applyDirectives(sourceText, 1, syntax).nextLine).toBe(expected);
		},
	);

	it.each([
		[
			"at the start of the file",
			hashSyntax,
			"# flint-disable-file other/rule\ncontent\n",
			"# flint-disable-file other/rule plugin/rule\ncontent\n",
		],
		[
			"after blank lines",
			hashSyntax,
			"\n\n# flint-disable-file other/rule\ncontent\n",
			"\n\n# flint-disable-file other/rule plugin/rule\ncontent\n",
		],
		[
			"in a comment with an end",
			blockSyntax,
			"<!-- flint-disable-file other/rule -->\ncontent\n",
			"<!-- flint-disable-file other/rule plugin/rule -->\ncontent\n",
		],
		[
			"after leading comments",
			hashSyntax,
			"# schema header\n\n# flint-disable-file other/rule\ncontent\n",
			"# schema header\n\n# flint-disable-file other/rule plugin/rule\ncontent\n",
		],
		[
			"after a multiline block comment",
			blockSyntax,
			"<!--\nlicense\n-->\n<!-- flint-disable-file other/rule -->\ncontent\n",
			"<!--\nlicense\n-->\n<!-- flint-disable-file other/rule plugin/rule -->\ncontent\n",
		],
	])(
		"adds the selection to an existing file directive %s",
		(_name, syntax, sourceText, expected) => {
			expect(applyDirectives(sourceText, 1, syntax).file).toBe(expected);
		},
	);

	it("leaves out the file directive when a later leading file directive already has the selection", () => {
		expect(
			applyDirectives(
				"# header\n# flint-disable-file other/rule\n# flint-disable-file plugin/rule\ncontent\n",
				3,
				hashSyntax,
			).file,
		).toBeUndefined();
	});

	it("does not add to a file directive that appears after content", () => {
		expect(
			applyDirectives(
				"# header\ncontent\n# flint-disable-file other/rule\n",
				1,
				hashSyntax,
			).file,
		).toBe(
			"# flint-disable-file plugin/rule\n# header\ncontent\n# flint-disable-file other/rule\n",
		);
	});

	it("does not add to a comment that never ends", () => {
		expect(
			applyDirectives(
				"<!-- flint-disable-file other/rule\ncontent\n",
				1,
				blockSyntax,
			).file,
		).toBe(
			"<!-- flint-disable-file plugin/rule -->\n<!-- flint-disable-file other/rule\ncontent\n",
		);
	});

	it("leaves out the next-line directive when the line is out of range", () => {
		expect(applyDirectives("first\nsecond\n", -1, hashSyntax).nextLine).toBe(
			undefined,
		);
		expect(applyDirectives("first\nsecond\n", 5, hashSyntax).nextLine).toBe(
			undefined,
		);
	});

	it("leaves out changes for directives that already have the selection", () => {
		expect(
			applyDirectives(
				"# flint-disable-file plugin/rule\n# flint-disable-next-line other/rule plugin/rule\ncontent\n",
				2,
				hashSyntax,
			),
		).toEqual({});
	});

	it("does not add the selection to directives of another type", () => {
		expect(
			applyDirectives(
				"# flint-disable-next-line other/rule\ncontent\n",
				1,
				hashSyntax,
			).file,
		).toBe(
			"# flint-disable-file plugin/rule\n# flint-disable-next-line other/rule\ncontent\n",
		);
		expect(
			applyDirectives(
				"# flint-disable-file other/rule\ncontent\n",
				1,
				hashSyntax,
			).nextLine,
		).toBe(
			"# flint-disable-file other/rule\n# flint-disable-next-line plugin/rule\ncontent\n",
		);
	});

	it("inserts a next-line directive after directive text that is not a comment", () => {
		const sourceText = "# flint-disable-next-line other/rule\ncontent\n";

		expect(
			applyDirectives(sourceText, 1, {
				...hashSyntax,
				getCommentOffsets: (text) =>
					new Set(
						[...hashSyntax.getCommentOffsets(text)].filter(
							(offset) => offset > 0,
						),
					),
			}),
		).toEqual({
			nextLine:
				"# flint-disable-next-line other/rule\n# flint-disable-next-line plugin/rule\ncontent\n",
		});
	});

	it("leaves out the next-line directive where a line can't be inserted", () => {
		const canInsertAbove = vi.fn(() => false);

		expect(
			applyDirectives("first\nsecond\n", 1, { ...hashSyntax, canInsertAbove }),
		).toEqual({
			file: "# flint-disable-file plugin/rule\nfirst\nsecond\n",
		});
		expect(canInsertAbove).toHaveBeenCalledWith("first\nsecond\n", 1);
	});

	it("adds to an existing next-line directive where a line can't be inserted", () => {
		expect(
			applyDirectives("# flint-disable-next-line other/rule\ncontent\n", 1, {
				...hashSyntax,
				canInsertAbove: () => false,
			}).nextLine,
		).toBe("# flint-disable-next-line other/rule plugin/rule\ncontent\n");
	});

	it("inserts the file directive at the offset from the syntax", () => {
		expect(
			applyDirectives("header\ncontent\n", 1, {
				...hashSyntax,
				getFileDirectiveOffset: () => "header\n".length,
			}).file,
		).toBe("header\n# flint-disable-file plugin/rule\ncontent\n");
	});

	it("adds to an existing file directive at the offset from the syntax", () => {
		expect(
			applyDirectives("header\n# flint-disable-file other/rule\ncontent\n", 2, {
				...hashSyntax,
				getFileDirectiveOffset: () => "header\n".length,
			}).file,
		).toBe("header\n# flint-disable-file other/rule plugin/rule\ncontent\n");
	});

	it("leaves out the file directive when the syntax has no offset for it", () => {
		expect(
			applyDirectives("content\n", 0, {
				...hashSyntax,
				getFileDirectiveOffset: () => undefined,
			}),
		).toEqual({
			nextLine: "# flint-disable-next-line plugin/rule\ncontent\n",
		});
	});

	it("leaves out directives that would not be comments", () => {
		const getCommentOffsets = vi.fn(() => new Set<number>());

		expect(
			applyDirectives("first\n  second\n", 1, {
				...hashSyntax,
				getCommentOffsets,
			}),
		).toEqual({});
		expect(getCommentOffsets.mock.calls).toEqual([
			["# flint-disable-file plugin/rule\nfirst\n  second\n"],
			["first\n  # flint-disable-next-line plugin/rule\n  second\n"],
		]);
	});

	it("reads the comments of the source text once", () => {
		const getCommentOffsets = vi.fn(hashSyntax.getCommentOffsets);
		const sourceText =
			"# header\n# flint-disable-file other/rule\n# flint-disable-next-line other/rule\ncontent\n";

		applyDirectives(sourceText, 3, { ...hashSyntax, getCommentOffsets });

		expect(
			getCommentOffsets.mock.calls.filter(([text]) => text === sourceText),
		).toHaveLength(1);
	});
});
