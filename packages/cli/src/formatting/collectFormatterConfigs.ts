import type { Formatter } from "formatly";
import { dirname, join, resolve } from "pathe";

import type { LinterHost, LinterHostDirectoryEntry } from "@flint.fyi/core";
import { pathKey } from "@flint.fyi/utils";

// Files that can change a formatter's output but aren't in its Formatly config file tester.
const sharedConfigFileNames = new Set([
	".editorconfig",
	".gitignore",
	".ignore",
	".pnp.cjs",
	".prettierignore",
	"bun.lock",
	"bun.lockb",
	"deno.lock",
	"npm-shrinkwrap.json",
	"package-lock.json",
	"package.json",
	"package.yaml",
	"pnpm-lock.yaml",
	"yarn.lock",
]);

const nestedFileNames = new Map([
	[".config", ["dprint.json", "dprint.jsonc"]],
	[".git", ["info/exclude"]],
	[
		// Lockfiles can change before the formatter and its plugins are installed,
		// so these files that package managers write on each install are checked too.
		"node_modules",
		[
			".package-lock.json",
			".pnpm/lock.yaml",
			".upm.lock",
			".vlt-lock.json",
			".yarn-integrity",
			".yarn-state.yml",
		],
	],
]);

/**
 * Finds the touch times of files that can change the formatter's output,
 * in the config root, the files' directories, and every directory above them.
 * Formatters don't stop looking for config files at the repository root.
 * @returns undefined if any touch time can't be read.
 */
export async function collectFormatterConfigs(
	host: LinterHost,
	configRoot: string,
	formatter: Formatter,
	filePaths: Iterable<string>,
): Promise<Record<string, number> | undefined> {
	const caseSensitiveFS = host.isCaseSensitiveFS();
	const currentDirectory = host.getCurrentDirectory();
	const directories = new Map<string, string>();

	function addDirectories(directory: string): void {
		let directoryKey = pathKey(directory, caseSensitiveFS);

		while (!directories.has(directoryKey)) {
			directories.set(directoryKey, directory);
			directory = dirname(directory);
			directoryKey = pathKey(directory, caseSensitiveFS);
		}
	}

	addDirectories(configRoot);
	for (const filePath of filePaths) {
		addDirectories(dirname(resolve(currentDirectory, filePath)));
	}

	try {
		const touchTimes = await Promise.all(
			Array.from(directories.values(), async (directory) => {
				const entries = await readDirectoryIfPossible(host, directory);
				const nestedPaths = entries.flatMap(({ name, type }) =>
					type === "directory"
						? (nestedFileNames.get(name) ?? []).map((nestedFileName) =>
								join(directory, name, nestedFileName),
							)
						: [],
				);

				const configs = await Promise.all(
					entries
						.filter(
							({ name, type }) =>
								type === "file" &&
								(formatter.testers.configFile.test(name) ||
									sharedConfigFileNames.has(name)),
						)
						.map(async ({ name }) => {
							const configPath = join(directory, name);
							return [
								configPath,
								await host.getFileTouchTime(configPath),
							] as const;
						}),
				);
				const nestedConfigs = await Promise.all(
					nestedPaths.map(
						async (nestedPath) =>
							[nestedPath, await host.getFileTouchTime(nestedPath)] as const,
					),
				);

				return [
					...configs,
					...nestedConfigs.filter(([, touchTime]) => touchTime !== undefined),
				];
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

// Directories above the config root may not be listable, such as a restricted /home.
async function readDirectoryIfPossible(
	host: LinterHost,
	directory: string,
): Promise<LinterHostDirectoryEntry[]> {
	try {
		return await host.readDirectory(directory);
	} catch {
		return [];
	}
}
