import type { TestCaseRules } from "../../testCases.ts";
import { selectComparedRules } from "./rules.ts";

export function createFlintConfigFile(rules: TestCaseRules): string {
	return `
import { defineConfig, ts } from "flint";

export default defineConfig({
	ignore: ["node_modules", "*.config.*"],
	use: [
		{
			files: ["src/**/*.ts"],
			rules: [
				ts.rules({
					${selectComparedRules(rules)
						.map(({ flint }) => `${flint}: true`)
						.join(",\n")}
				}),
			],
		},
	],
});
`;
}
