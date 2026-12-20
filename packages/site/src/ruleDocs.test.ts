import { existsSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { getFlintRuleId, ruleData } from "@flint.fyi/rule-data";

describe("rule docs", () => {
	it("should have a docs page for every implemented rule", () => {
		const missing = ruleData
			.filter(({ flint }) => flint.status === "implemented")
			.filter(
				({ flint }) =>
					!existsSync(
						path.join(
							import.meta.dirname,
							"content/docs/rules",
							flint.plugin,
							`${flint.name}.mdx`,
						),
					),
			)
			.map(({ flint }) => getFlintRuleId(flint.plugin, flint.name));

		expect(missing).toEqual([]);
	});
});
