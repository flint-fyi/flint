import { describe, expect, it, vi } from "vitest";

import { loadTsrsBinding } from "./loadTsrsBinding.ts";

vi.mock("node:module", () => ({
	createRequire: () => () => {
		throw new Error("Cannot find module '../tsrs.node'");
	},
}));

describe(loadTsrsBinding, () => {
	it("says how to build the binding when it can't be loaded", () => {
		expect(loadTsrsBinding).toThrow(
			"pnpm --filter=typescript-language build:tsrs",
		);
	});
});
