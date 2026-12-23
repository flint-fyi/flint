import type { Formatter } from "formatly";
import { dirname, isAbsolute, join, relative, resolve } from "pathe";

import type { LinterHost } from "@flint.fyi/core";
import { pathKey } from "@flint.fyi/utils";

// Files besides a formatter's own config that can change what it outputs:
// ignore files, EditorConfig, a package.json "prettier" key, and lockfiles that pin its version.
const sharedConfigFileNames = new Set([
	".editorconfig",
	".gitignore",
	".prettierignore",
	"bun.lock",
	"bun.lockb",
	"deno.lock",
	"npm-shrinkwrap.json",
	"package-lock.json",
	"package.json",
	"pnpm-lock.yaml",
	"yarn.lock",
]);

/**
 * Finds the touch times of files that can change the formatter's output,
 * in the config root and each directory from the files up to it.
 * @returns undefined if any directory or touch time can't be read.
 */
export async function collectFormatterConfigs(
	host: LinterHost,
	configRoot: string,
	formatter: Formatter,
	filePaths: Iterable<string>,
): Promise<Record<string, number> | undefined> {
	const caseSensitiveFS = host.isCaseSensitiveFS();
	const currentDirectory = host.getCurrentDirectory();
	const configRootKey = pathKey(configRoot, caseSensitiveFS);
	const directories = new Map([[configRootKey, configRoot]]);

	for (const filePath of filePaths) {
		let directory = dirname(resolve(currentDirectory, filePath));
		let directoryKey = pathKey(directory, caseSensitiveFS);

		while (
			!directories.has(directoryKey) &&
			isWithin(configRootKey, directoryKey)
		) {
			directories.set(directoryKey, directory);
			directory = dirname(directory);
			directoryKey = pathKey(directory, caseSensitiveFS);
		}
	}

	try {
		const touchTimes = await Promise.all(
			Array.from(directories.values(), async (directory) => {
				const entries = await host.readDirectory(directory);

				return await Promise.all(
					entries
						.filter(
							({ name, type }) =>
								type === "file" &&
								(formatter.testers.configFile.test(name) ||
									sharedConfigFileNames.has(name)),
						)
						.map(async ({ name }): Promise<[string, number | undefined]> => {
							const configPath = join(directory, name);
							return [configPath, await host.getFileTouchTime(configPath)];
						}),
				);
			}),
		);

		const configs: Record<string, number> = {};

		for (const [configPath, touchTime] of touchTimes.flat()) {
			if (touchTime === undefined) {
				return undefined;
			}

			configs[configPath] = touchTime;
		}

		return configs;
	} catch {
		return undefined;
	}
}

function isWithin(parent: string, child: string): boolean {
	const relativePath = relative(parent, child);
	return (
		relativePath !== ".." &&
		!relativePath.startsWith("../") &&
		!isAbsolute(relativePath)
	);
}
