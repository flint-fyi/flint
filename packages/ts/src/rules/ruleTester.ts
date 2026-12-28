import { describe, it } from "vitest";

import { RuleTester } from "@flint.fyi/rule-tester";
import { createRuleTesterTSConfig } from "@flint.fyi/typescript-language";

export const ruleTester = new RuleTester({
	defaults: {
		fileName: "file.ts",
		files: createRuleTesterTSConfig(),
	},
	describe,
	diskBackedFSRoot: import.meta.dirname,
	it,
});

export const scriptRuleTester = new RuleTester({
	defaults: {
		fileName: "file.ts",
		files: {
			...createRuleTesterTSConfig({
				moduleDetection: "auto",
			}),
			"package.json": JSON.stringify({ type: "commonjs" }),
		},
	},
	describe,
	diskBackedFSRoot: import.meta.dirname,
	it,
});

export const domLibRuleTester = new RuleTester({
	defaults: {
		fileName: "file.ts",
		files: createRuleTesterTSConfig({
			lib: ["esnext", "dom"],
		}),
	},
	describe,
	diskBackedFSRoot: import.meta.dirname,
	it,
});
