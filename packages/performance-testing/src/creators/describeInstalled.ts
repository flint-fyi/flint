import fs from "node:fs/promises";
import path from "node:path";

export const packageDirectory: string = path.resolve(
	import.meta.dirname,
	"../..",
);

/**
 * Finds which version of a dependency this repository has installed.
 */
export async function describeInstalled(
	fromDirectory: string,
	dependency: string,
): Promise<string> {
	const { name, version } = JSON.parse(
		(
			await fs.readFile(
				path.join(fromDirectory, "node_modules", dependency, "package.json"),
			)
		).toString(),
	) as { name: string; version: string };

	return name === dependency ? version : `npm:${name}@${version}`;
}
