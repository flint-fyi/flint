import { createRequire } from "node:module";
import path from "node:path";

import type { Linter } from "./parseReports.ts";
import type { Command } from "./quoteCommand.ts";
import { resolveLinterCommand } from "./resolveLinterCommand.ts";

/**
 * Creates the command that lints the current directory with a workspace's linter.
 * Without a cache location, Flint ignores its cache: repeated runs would
 * otherwise be warm while ESLint's never are.
 */
export async function createLinterCommand(
	linter: Linter,
	workspacePath: string,
	cacheLocation: string | undefined,
): Promise<Command> {
	const command = await resolveLinterCommand(
		linter,
		createRequire(path.resolve(workspacePath, "package.json")).resolve(
			`${linter}/package.json`,
		),
	);

	switch (linter) {
		case "eslint":
			return command;

		case "flint":
			return [
				...command,
				...(cacheLocation === undefined
					? ["--cache-ignore"]
					: ["--cache-location", cacheLocation]),
				"--skip-formatting",
				"--skip-language-reports",
			];

		case "oxlint":
			return [...command, "--no-ignore=vcs"];
	}
}
