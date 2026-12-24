import type { Formatter } from "formatly";
import { dirname, join, resolve } from "pathe";

import type { LinterHost } from "@flint.fyi/core";

// Files that can change a formatter's output but aren't in its Formatly config file tester.
const sharedConfigPaths = [
	".config/dprint.json",
	".config/dprint.jsonc",
	".editorconfig",
	".git/info/exclude",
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

	// Lockfiles can change before the formatter and its plugins are installed,
	// so these files that package managers write on each install are checked too.
	"node_modules/.package-lock.json",
	"node_modules/.pnpm/lock.yaml",
	"node_modules/.upm.lock",
	"node_modules/.vlt-lock.json",
	"node_modules/.yarn-integrity",
	"node_modules/.yarn-state.yml",

	// Bun doesn't write a file on each install, so its formatter upgrades are found here.
	"node_modules/@biomejs/biome/package.json",
	"node_modules/dprint/package.json",
	"node_modules/oxfmt/package.json",
	"node_modules/prettier/package.json",
];

/**
 * Finds the touch times of files that can change the formatter's output,
 * in the config root, the files' directories, and every directory above them.
 * Formatters don't stop looking for config files at the repository root.
 */
export async function collectFormatterConfigs(
	host: LinterHost,
	configRoot: string,
	formatter: Formatter,
	filePaths: Iterable<string>,
): Promise<Record<string, number>> {
	const currentDirectory = host.getCurrentDirectory();
	const configs: Record<string, number> = {};
	const directories = new Set<string>();

	for (let directory of [
		configRoot,
		...Array.from(filePaths, (filePath) =>
			dirname(resolve(currentDirectory, filePath)),
		),
	]) {
		while (!directories.has(directory)) {
			directories.add(directory);
			directory = dirname(directory);
		}
	}

	await Promise.all(
		Array.from(directories, async (directory) => {
			// Directories above the config root may not be listable, such as a restricted /home.
			const entries = await host.readDirectory(directory).catch(() => []);
			const configPaths = entries.flatMap(({ name }) =>
				formatter.testers.configFile.test(name)
					? [name]
					: sharedConfigPaths.filter(
							(configPath) =>
								configPath === name || configPath.startsWith(`${name}/`),
						),
			);

			await Promise.all(
				configPaths.map(async (relativePath) => {
					const configPath = join(directory, relativePath);
					const touchTime = await host
						.getFileTouchTime(configPath)
						.catch(() => undefined);
					if (touchTime !== undefined) {
						configs[configPath] = touchTime;
					}
				}),
			);
		}),
	);

	return configs;
}
