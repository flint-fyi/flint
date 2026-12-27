import { describe, expect, it } from "vitest";

import { getPlaygroundCodeChange } from "./getPlaygroundCodeChange.ts";

describe(getPlaygroundCodeChange, () => {
	it("returns an empty change when the code is the same", () => {
		expect(getPlaygroundCodeChange("abc", "abc")).toEqual({
			begin: 3,
			end: 3,
			text: "",
		});
	});

	it("leaves shared code at each end alone", () => {
		expect(getPlaygroundCodeChange("var a = 1;", "const a = 1;")).toEqual({
			begin: 0,
			end: 3,
			text: "const",
		});
	});

	it("covers everything between the first and last differences", () => {
		expect(getPlaygroundCodeChange("a-b-c-d", "a+b-c+d")).toEqual({
			begin: 1,
			end: 6,
			text: "+b-c+",
		});
	});

	it("doesn't share the same characters at both ends", () => {
		expect(getPlaygroundCodeChange("aa", "a")).toEqual({
			begin: 1,
			end: 2,
			text: "",
		});
	});

	it("returns an insertion when code is only added", () => {
		expect(getPlaygroundCodeChange("ac", "abc")).toEqual({
			begin: 1,
			end: 1,
			text: "b",
		});
	});
});
