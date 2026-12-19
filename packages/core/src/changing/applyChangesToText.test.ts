import { describe, expect, it } from "vitest";

import type { FileChangeset } from "../types/changes.ts";
import { applyChangesToText } from "./applyChangesToText.ts";

const text = "value = other + 1;";

const wrapInParentheses: FileChangeset = {
	patches: [
		{ range: { begin: 8, end: 8 }, text: "(" },
		{ range: { begin: 17, end: 17 }, text: ")" },
	],
};

describe(applyChangesToText, () => {
	it("returns the text unchanged when there are no change sets", () => {
		expect(applyChangesToText([], text)).toBe(text);
	});

	it("applies every change in a change set", () => {
		expect(applyChangesToText([wrapInParentheses], text)).toBe(
			"value = (other + 1);",
		);
	});

	it("skips a whole change set when one of its changes overlaps an earlier change set", () => {
		const replaceTail = {
			patches: [{ range: { begin: 14, end: 18 }, text: "+ 2;" }],
		};

		expect(applyChangesToText([wrapInParentheses, replaceTail], text)).toBe(
			"value = (other + 1);",
		);
	});

	it("keeps the change set that starts earlier when change sets overlap", () => {
		const replaceOther = {
			patches: [{ range: { begin: 8, end: 13 }, text: "another" }],
		};
		const replaceSum = {
			patches: [{ range: { begin: 8, end: 17 }, text: "total" }],
		};
		const replaceStart = {
			patches: [{ range: { begin: 0, end: 13 }, text: "first" }],
		};

		expect(
			applyChangesToText([replaceOther, replaceSum, replaceStart], text),
		).toBe("first + 1;");
	});

	it("keeps the change set reported first when change sets have the same range", () => {
		const replaceWithTwo = {
			patches: [{ range: { begin: 16, end: 17 }, text: "2" }],
		};
		const replaceWithThree = {
			patches: [{ range: { begin: 16, end: 17 }, text: "3" }],
		};

		expect(applyChangesToText([replaceWithTwo, replaceWithThree], text)).toBe(
			"value = other + 2;",
		);
	});

	it("skips a change set that touches an earlier change set", () => {
		const replaceName = {
			patches: [{ range: { begin: 0, end: 5 }, text: "result" }],
		};
		const replaceSpace = {
			patches: [{ range: { begin: 5, end: 6 }, text: "  " }],
		};

		expect(applyChangesToText([replaceSpace, replaceName], text)).toBe(
			"result = other + 1;",
		);
	});

	it("applies changes within one change set that touch each other", () => {
		const replaceAndInsert = {
			patches: [
				{ range: { begin: 8, end: 13 }, text: "another" },
				{ range: { begin: 8, end: 8 }, text: "(" },
				{ range: { begin: 13, end: 13 }, text: ")" },
			],
		};

		expect(applyChangesToText([replaceAndInsert], text)).toBe(
			"value = (another) + 1;",
		);
	});

	it("skips a change set whose own changes overlap each other", () => {
		const selfOverlapping = {
			patches: [
				{ range: { begin: 0, end: 10 }, text: "a" },
				{ range: { begin: 5, end: 15 }, text: "b" },
			],
		};
		const replaceOne = {
			patches: [{ range: { begin: 16, end: 17 }, text: "2" }],
		};

		expect(applyChangesToText([selfOverlapping, replaceOne], text)).toBe(
			"value = other + 2;",
		);
	});

	it("applies non-conflicting change sets regardless of their given order", () => {
		const replaceName = {
			patches: [{ range: { begin: 0, end: 5 }, text: "result" }],
		};

		expect(applyChangesToText([wrapInParentheses, replaceName], text)).toBe(
			"result = (other + 1);",
		);
	});
});
