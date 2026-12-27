import ignore from "ignore";
import { dirname, join } from "pathe";

import {
	normalizePath,
	nullThrows,
	pathKey,
	type PathKey,
} from "@flint.fyi/utils";

import type { LinterHost } from "../types/host.ts";
import { relativeWithinDirectory } from "../utils/relativeWithinDirectory.ts";
import { resolveGitExcludePath } from "./resolveGitExcludePath.ts";

export type GitignoreFilter = (filePathAbsolute: string) => boolean;

interface DirectoryMatcher {
	readonly directory: string;
	readonly parent: DirectoryMatcher | undefined;
	readonly rules: ignore.Ignore;
}

type DirectoryState = IncludedDirectory | { readonly included: false };

interface IncludedDirectory {
	readonly included: true;
	readonly matcher: DirectoryMatcher | undefined;
}

const excludedDirectory: DirectoryState = { included: false };

export function createGitignoreFilter(host: LinterHost): GitignoreFilter {
	const cwd = host.getCurrentDirectory();
	const caseSensitiveFs = host.isCaseSensitiveFS();
	const directories = new Map<PathKey, DirectoryState>();
	directories.set(
		pathKey(cwd, caseSensitiveFs),
		includeDirectory(
			cwd,
			{ included: true, matcher: undefined },
			resolveGitExcludePath(host, cwd),
		),
	);

	function readIgnoreFile(directory: string): string | undefined {
		const filePath = join(directory, ".gitignore");
		return host.fileTypeSync(filePath) === "file"
			? host.readFileSync(filePath)
			: undefined;
	}

	function includeDirectory(
		directory: string,
		inherited: IncludedDirectory,
		excludePath?: string,
	): IncludedDirectory {
		const exclude = excludePath && host.readFileSync(excludePath);
		const gitignore = readIgnoreFile(directory);
		if (!exclude && !gitignore) {
			return inherited;
		}

		const rules = ignore({ ignoreCase: !caseSensitiveFs });
		if (exclude) {
			rules.add(exclude);
		}
		if (gitignore) {
			rules.add(gitignore);
		}

		return {
			included: true,
			matcher: {
				directory,
				parent: inherited.matcher,
				rules,
			},
		};
	}

	function getDirectoryState(directory: string): DirectoryState {
		const key = pathKey(directory, caseSensitiveFs);
		const cached = directories.get(key);
		if (cached) {
			return cached;
		}

		const parent = getDirectoryState(dirname(directory));
		const state =
			parent.included && !isPathIgnored(directory, true, parent)
				? includeDirectory(directory, parent)
				: excludedDirectory;
		directories.set(key, state);
		return state;
	}

	function isPathIgnored(
		pathAbsolute: string,
		isDirectory: boolean,
		parent: IncludedDirectory,
	): boolean {
		for (let matcher = parent.matcher; matcher; matcher = matcher.parent) {
			// The cached directory may have different casing from this path.
			const relativePath = nullThrows(
				relativeWithinDirectory(
					pathAbsolute,
					matcher.directory,
					caseSensitiveFs,
				),
				"Expected the .gitignore directory to contain the path",
			);
			const result = matcher.rules.test(
				relativePath + (isDirectory ? "/" : ""),
			);
			if (result.ignored || result.unignored) {
				return result.ignored;
			}
		}
		return false;
	}

	return (filePathAbsolute: string) => {
		const filePath = normalizePath(filePathAbsolute);
		if (!relativeWithinDirectory(filePath, cwd, caseSensitiveFs)) {
			return true;
		}

		const parent = getDirectoryState(dirname(filePath));
		return parent.included && !isPathIgnored(filePath, false, parent);
	};
}
