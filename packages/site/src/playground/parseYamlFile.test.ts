import { describe, expect, it } from "vitest";

import { parseYamlFile } from "./parseYamlFile.ts";

describe(parseYamlFile, () => {
	it("returns an AST with each node's range and text", () => {
		const parsed = parseYamlFile("name: flint\n");

		expect(parsed).toEqual({
			ast: expect.objectContaining({ end: 12, kind: "root", start: 0 }),
		});
		expect(JSON.stringify(parsed)).toContain(
			'{"end":11,"kind":"plain","properties":{},"start":6,"text":"flint"}',
		);
	});

	it("returns a report for a syntax error, with a zero-indexed line and column", () => {
		expect(parseYamlFile("a: [1\nb: }")).toEqual({
			syntaxReport: {
				begin: 6,
				column: 0,
				end: 7,
				id: "SyntaxError",
				line: 1,
				message:
					"Flow sequence in block collection must be sufficiently indented and end with a ]",
				source: "language",
			},
		});
	});
});
