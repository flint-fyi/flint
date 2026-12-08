import { afterAll, describe, it } from "vitest";

import { RuleTester } from "@flint.fyi/rule-tester";
import { createRuleTesterTSConfig } from "@flint.fyi/typescript-language";

export const ruleTester = new RuleTester({
	afterAll,
	defaults: {
		fileName: "file.ts",
		files: createRuleTesterTSConfig({
			types: ["vitest/globals"],
		}),
	},
	describe,
	diskBackedFSRoot: import.meta.dirname,
	it,
});

export const nodeRuleTester = new RuleTester({
	afterAll,
	defaults: {
		fileName: "file.ts",
		files: createRuleTesterTSConfig({
			types: ["vitest/globals", "node"],
		}),
	},
	describe,
	diskBackedFSRoot: import.meta.dirname,
	it,
});
