import { md } from "../plugin.ts";
import { markdownArbitrary } from "./markdownArbitrary.ts";
import { ruleTester } from "./ruleTester.ts";

for (const rule of md.rulesById.values()) {
	ruleTester.fuzz(rule, { code: markdownArbitrary });
}
