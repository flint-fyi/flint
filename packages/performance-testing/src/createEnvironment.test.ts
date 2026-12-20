import { describe, expect, it } from "vitest";

import { createEnvironment } from "./createEnvironment.ts";

describe(createEnvironment, () => {
	it("only keeps what programs need to start when the shell sets more", () => {
		expect(
			createEnvironment(
				{ environment: { BACKEND: "tsgo" } },
				{
					BACKEND: "other",
					HOME: "/home",
					NODE_OPTIONS: "--prof",
					NODE_V8_COVERAGE: "/coverage",
					Path: "/bin",
				},
			),
		).toEqual({ BACKEND: "tsgo", HOME: "/home", Path: "/bin" });
	});
});
