import { join, resolve } from "pathe";

import type { LinterHost } from "../types/host.ts";

export function resolveGitExcludePath(
	host: LinterHost,
	directory: string,
): string {
	const gitPath = join(directory, ".git");

	// If `.git` is a file, it means the git directory is elsewhere.
	const gitPointer = host.readFileSync(gitPath)?.match(/^gitdir: (.+)/u)?.[1];
	const gitDirectory = gitPointer ? resolve(directory, gitPointer) : gitPath;

	// If that directory has a `commondir` file, as in linked worktrees, `info/exclude` is elsewhere too.
	const commonFile = host.readFileSync(join(gitDirectory, "commondir"));
	if (!commonFile) {
		return join(gitDirectory, "info/exclude");
	}

	const commonPointer = commonFile.replace(/[\r\n]+$/u, "");
	return resolve(gitDirectory, commonPointer, "info/exclude");
}
