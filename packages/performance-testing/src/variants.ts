import type { Linter } from "./parseReports.ts";

export interface Variant {
	/** Names of native processes the linter should start, if that's known. */
	childNames?: readonly string[];

	environment?: Record<string, string>;
	linter: Linter;
	name: string;

	/** Whether to only measure this when it's asked for. */
	optional?: boolean;

	/** The directory of generated cases with this variant's installed linter. */
	workspace: string;
}

export const eslintWorkspace = "eslint";
export const oxlintWorkspace = "oxlint";

/** What ps calls the native type checkers that linters start. */
export const nativeProcessNames: readonly string[] = [
	"tsc",
	"tsgolint",
	"tsrs",
];

/**
 * Each thing that can be measured in one session: typescript-eslint's backends,
 * Oxlint, and every Flint checkout that cases were generated for.
 */
export function createVariants(checkoutNames: readonly string[]): Variant[] {
	return [
		createESLintVariant("tseslint", "", []),
		createESLintVariant("tseslint-tsgo", "tsgo", ["tsc"]),
		createESLintVariant("tseslint-tsrs", "tsrs", ["tsrs"]),
		{
			childNames: ["tsgolint"],
			linter: "oxlint",
			name: "oxlint",
			optional: true,
			workspace: oxlintWorkspace,
		},
		...checkoutNames.map((name): Variant => ({
			linter: "flint",
			name,
			workspace: name,
		})),
	];
}

// typescript-eslint silently falls back to its classic backend when it doesn't
// recognize a name, so childNames checks that the backend was really used.
function createESLintVariant(
	name: string,
	backend: string,
	childNames: string[],
): Variant {
	return {
		childNames,
		environment: { TYPESCRIPT_ESLINT_EXPERIMENTAL_BACKEND: backend },
		linter: "eslint",
		name,
		optional: backend !== "",
		workspace: eslintWorkspace,
	};
}
