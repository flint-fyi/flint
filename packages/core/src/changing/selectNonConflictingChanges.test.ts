import { describe, expect, it } from "vitest";

import { selectNonConflictingChanges } from "./selectNonConflictingChanges.ts";

describe(selectNonConflictingChanges, () => {
	it("returns no changes when there are no change sets", () => {
		expect(selectNonConflictingChanges([])).toEqual([]);
	});

	it("skips empty change sets", () => {
		const replaceFirst = { range: { begin: 0, end: 1 }, text: "a" };

		expect(
			selectNonConflictingChanges([
				{ patches: [] },
				{ patches: [replaceFirst] },
			]),
		).toEqual([replaceFirst]);
	});

	it("orders the selected changes from the start of the text to its end", () => {
		const insertFirst = { range: { begin: 0, end: 0 }, text: "a" };
		const replaceSecond = { range: { begin: 2, end: 3 }, text: "b" };
		const replaceThird = { range: { begin: 5, end: 6 }, text: "c" };
		const insertLast = { range: { begin: 9, end: 9 }, text: "d" };

		expect(
			selectNonConflictingChanges([
				{ patches: [insertLast, replaceThird] },
				{ patches: [replaceSecond] },
				{ patches: [insertFirst] },
			]),
		).toEqual([insertFirst, replaceSecond, replaceThird, insertLast]);
	});

	it("skips a change set that falls between the changes of an earlier change set", () => {
		const insertFirst = { range: { begin: 0, end: 0 }, text: "a" };
		const insertLast = { range: { begin: 9, end: 9 }, text: "b" };
		const replaceMiddle = { range: { begin: 5, end: 6 }, text: "c" };

		expect(
			selectNonConflictingChanges([
				{ patches: [replaceMiddle] },
				{ patches: [insertLast, insertFirst] },
			]),
		).toEqual([insertFirst, insertLast]);
	});
});
