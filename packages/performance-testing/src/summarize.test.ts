import { describe, expect, it } from "vitest";

import { summarize } from "./summarize.ts";

describe(summarize, () => {
	it("uses the sample standard deviation when given several values", () => {
		expect(summarize([2, 4, 9])).toEqual({
			mean: 5,
			standardDeviation: Math.sqrt(13),
		});
	});

	it("has no standard deviation when given one value", () => {
		expect(summarize([2])).toEqual({ mean: 2, standardDeviation: undefined });
	});
});
