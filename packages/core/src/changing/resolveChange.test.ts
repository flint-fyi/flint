import { describe, expect, it } from "vitest";

import { resolveChange } from "./resolveChange.ts";

describe("resolveChange", () => {
	it("resolves a change for the source file to that file", () => {
		const actual = resolveChange(
			{ range: { begin: 1, end: 3 }, text: "updated" },
			"/root/source.ts",
		);

		expect(actual).toEqual([
			{
				filePath: "/root/source.ts",
				range: { begin: 1, end: 3 },
				text: "updated",
			},
		]);
	});

	it("resolves each change of a suggestion for files to its own file", () => {
		const actual = resolveChange(
			{
				files: {
					"/root/first.ts": [
						{ range: { begin: 0, end: 1 }, text: "a" },
						{ range: { begin: 5, end: 6 }, text: "b" },
					],
					"/root/second.ts": [{ range: { begin: 2, end: 4 }, text: "c" }],
					"/root/skipped.ts": undefined,
				},
				id: "suggestion",
			},
			"/root/source.ts",
		);

		expect(actual).toEqual([
			{ filePath: "/root/first.ts", range: { begin: 0, end: 1 }, text: "a" },
			{ filePath: "/root/first.ts", range: { begin: 5, end: 6 }, text: "b" },
			{ filePath: "/root/second.ts", range: { begin: 2, end: 4 }, text: "c" },
		]);
	});
});
