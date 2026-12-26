import ignore from "ignore";
import { dirname, join, relative } from "pathe";

import { normalizePath, pathKey, type PathKey } from "@flint.fyi/utils";

import type { LinterHost } from "../types/host.ts";
import { relativeWithinDirectory } from "../utils/relativeWithinDirectory.ts";

export type GitignoreFilter = (filePathAbsolute: string) => boolean;

export function createGitignoreFilter(host: LinterHost): GitignoreFilter {
	const cwd = normalizePath(host.getCurrentDirectory());
	const caseSensitiveFs = host.isCaseSensitiveFS();
	const matchers = new Map<PathKey, ignore.Ignore | undefined>();
	const includedPaths = new Map<string, boolean>();

	function matcherForDirectory(directory: string): ignore.Ignore | undefined {
		const key = pathKey(directory, caseSensitiveFs);
		if (matchers.has(key)) {
			return matchers.get(key);
		}

		let matcher: ignore.Ignore | undefined;
		const gitignorePath = join(directory, ".gitignore");
		if (host.fileTypeSync(gitignorePath) === "file") {
			const content = host.readFileSync(gitignorePath);
			if (content !== undefined) {
				matcher = ignore({ ignoreCase: !caseSensitiveFs }).add(content);
			}
		}

		matchers.set(key, matcher);
		return matcher;
	}

	function isPathIgnored(pathAbsolute: string, isDirectory: boolean): boolean {
		let directory = dirname(pathAbsolute);
		while (true) {
			const matcher = matcherForDirectory(directory);
			if (matcher) {
				const relativePath =
					relative(directory, pathAbsolute) + (isDirectory ? "/" : "");
				const result = matcher.test(relativePath);
				if (result.ignored || result.unignored) {
					return result.ignored;
				}
			}
			if (directory === cwd) {
				return false;
			}
			directory = dirname(directory);
		}
	}

	return (filePathAbsolute: string) => {
		const path = relativeWithinDirectory(
			normalizePath(filePathAbsolute),
			cwd,
			caseSensitiveFs,
		);
		if (!path) {
			return true;
		}

		// Preserve cwd's casing so both parent walks stop on an exact match.
		let current = join(cwd, path);
		let isDirectory = false;
		let included = true;
		const uncheckedPaths: string[] = [];
		while (current !== cwd) {
			const key = pathKey(current, caseSensitiveFs) + (isDirectory ? "/" : "");
			const cached = includedPaths.get(key);
			if (cached !== undefined) {
				included = cached;
				break;
			}
			uncheckedPaths.push(key);
			if (isPathIgnored(current, isDirectory)) {
				included = false;
				break;
			}
			current = dirname(current);
			isDirectory = true;
		}
		for (const key of uncheckedPaths) {
			includedPaths.set(key, included);
		}
		return included;
	};
}
