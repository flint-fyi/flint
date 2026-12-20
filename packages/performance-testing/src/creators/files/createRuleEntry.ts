// Options for ESLint rules, and Oxlint's ports of them, whose defaults check
// something other than what their Flint equivalents do.
const ruleOptions = new Map([["one-var", "never"]]);

export function createRuleEntry(
	eslintRule: string,
): "error" | ["error", string] {
	const option = ruleOptions.get(eslintRule);

	return option === undefined ? "error" : ["error", option];
}
