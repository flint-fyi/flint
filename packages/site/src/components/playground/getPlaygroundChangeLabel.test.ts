import { describe, expect, it } from "vitest";

import { getPlaygroundChangeLabel } from "./getPlaygroundChangeLabel.ts";

describe(getPlaygroundChangeLabel, () => {
	it("keeps a single word, capitalized", () => {
		expect(getPlaygroundChangeLabel("Fix")).toBe("Fix");
	});

	it("splits a camelCase id into words", () => {
		expect(getPlaygroundChangeLabel("removeDebugger")).toBe("Remove debugger");
	});

	it("splits after digits", () => {
		expect(getPlaygroundChangeLabel("useEs2015Syntax")).toBe(
			"Use es2015 syntax",
		);
	});
});
