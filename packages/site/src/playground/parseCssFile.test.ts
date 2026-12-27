import { describe, expect, it } from "vitest";

import { parseCssFile } from "./parseCssFile.ts";

describe(parseCssFile, () => {
	it("returns an AST with each node's range and text", () => {
		expect(parseCssFile("a { color: red; }")).toEqual({
			ast: expect.objectContaining({
				end: 17,
				kind: "StyleSheet",
				properties: {
					children: [
						expect.objectContaining({
							kind: "Rule",
							properties: {
								block: expect.objectContaining({
									properties: {
										children: [
											expect.objectContaining({
												end: 14,
												kind: "Declaration",
												start: 4,
												text: "color",
											}),
										],
									},
								}),
								prelude: expect.objectContaining({ kind: "SelectorList" }),
							},
						}),
					],
				},
				start: 0,
			}),
		});
	});

	it("still returns an AST for CSS with syntax errors", () => {
		expect(parseCssFile("a { color: ; ")).toEqual({
			ast: expect.objectContaining({ kind: "StyleSheet" }),
		});
	});
});
