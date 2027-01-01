import { describe, expect, it } from "vitest";

import { serializeSyntaxTree } from "./serializeSyntaxTree.ts";

describe(serializeSyntaxTree, () => {
	it("serializes child nodes with offsets from loc or position", () => {
		expect(
			serializeSyntaxTree({
				children: [
					{
						loc: { end: { offset: 5 }, start: { offset: 2 } },
						name: "color",
						type: "Identifier",
					},
					"not a node",
				],
				position: { end: { offset: 9 }, start: { offset: 0 } },
				type: "Root",
				value: { position: undefined, type: "Value", value: 1 },
			} as { type: string }),
		).toEqual({
			end: 9,
			kind: "Root",
			properties: {
				children: [
					{
						end: 5,
						kind: "Identifier",
						properties: {},
						start: 2,
						text: "color",
					},
				],
				value: { end: 0, kind: "Value", properties: {}, start: 0, text: "1" },
			},
			start: 0,
		});
	});

	it("adds a node's unit to its text", () => {
		expect(
			serializeSyntaxTree({ type: "Dimension", unit: "px", value: "1" } as {
				type: string;
			}),
		).toEqual({
			end: 0,
			kind: "Dimension",
			properties: {},
			start: 0,
			text: "1px",
		});
	});

	it("leaves out lists without any nodes", () => {
		expect(
			serializeSyntaxTree({ comments: [], type: "root" } as { type: string }),
		).toEqual({ end: 0, kind: "root", properties: {}, start: 0 });
	});
});
