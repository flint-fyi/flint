import { describe, expect, it } from "vitest";

import { selectNonConflictingChanges } from "./selectNonConflictingChanges.ts";

describe(selectNonConflictingChanges, () => {
	it("returns no change sets when there are no change sets", () => {
		expect(selectNonConflictingChanges(new Map())).toEqual(new Map());
	});

	it("keeps empty change sets without letting them block others", () => {
		const replaceFirst = { range: { begin: 0, end: 1 }, text: "a" };

		expect(
			Array.from(
				selectNonConflictingChanges(
					new Map([
						["firstChange", [replaceFirst]],
						["withoutChanges", []],
					]),
				),
			),
		).toEqual([
			["withoutChanges", []],
			["firstChange", [replaceFirst]],
		]);
	});

	it("orders the selected change sets and their changes from the start of the text to its end", () => {
		const insertFirst = { range: { begin: 0, end: 0 }, text: "a" };
		const replaceSecond = { range: { begin: 2, end: 3 }, text: "b" };
		const replaceThird = { range: { begin: 5, end: 6 }, text: "c" };
		const insertLast = { range: { begin: 9, end: 9 }, text: "d" };

		const selected = selectNonConflictingChanges(
			new Map([
				["end", [insertLast, replaceThird]],
				["middle", [replaceSecond]],
				["start", [insertFirst]],
			]),
		);

		expect(Array.from(selected)).toEqual([
			["start", [insertFirst]],
			["middle", [replaceSecond]],
			["end", [replaceThird, insertLast]],
		]);
	});

	it("skips a change set that falls between the changes of an earlier change set", () => {
		const insertFirst = { range: { begin: 0, end: 0 }, text: "a" };
		const insertLast = { range: { begin: 9, end: 9 }, text: "b" };
		const replaceMiddle = { range: { begin: 5, end: 6 }, text: "c" };

		expect(
			selectNonConflictingChanges(
				new Map([
					["middle", [replaceMiddle]],
					["outer", [insertLast, insertFirst]],
				]),
			),
		).toEqual(new Map([["outer", [insertFirst, insertLast]]]));
	});
});
