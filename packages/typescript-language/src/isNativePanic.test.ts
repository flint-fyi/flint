import { describe, expect, it } from "vitest";

import { isNativePanic } from "./isNativePanic.ts";

describe(isNativePanic, () => {
	it("returns true when the native process answered with a panic", () => {
		expect(isNativePanic(new Error("panic: invalid surrogate pair"))).toBe(
			true,
		);
	});

	it("returns false when the native process answered with another error", () => {
		expect(isNativePanic(new Error("Could not parse TypeScript config"))).toBe(
			false,
		);
	});

	it("returns false when the thrown value is not an error", () => {
		expect(isNativePanic("panic: invalid surrogate pair")).toBe(false);
	});
});
