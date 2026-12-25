import fs from "node:fs/promises";
import path from "node:path";

interface PackageData {
	dependencies?: Record<string, string>;
	name: string;
	optionalDependencies?: Record<string, string>;
	version: string;
}

const packCommand =
	"pnpm build && pnpm --filter=typescript-language --if-present build:tsrs && pnpm --filter-prod flint... --filter-prod @flint.fyi/astro... --filter-prod @flint.fyi/svelte... --filter-prod @flint.fyi/vue... pack";

export async function getFlintArtifacts(
	rootPath: string,
	packageNames: readonly string[] = ["flint"],
): Promise<Map<string, string>> {
	const packageData = await Promise.all(
		// The second pattern finds the native addon's platform packages.
		(
			await Array.fromAsync(
				fs.glob(["packages/*/package.json", "packages/*/npm/*/package.json"], {
					cwd: rootPath,
				}),
			)
		).map(
			async (packageFile) =>
				JSON.parse(
					(await fs.readFile(path.join(rootPath, packageFile))).toString(),
				) as PackageData,
		),
	);
	const packages = new Map(packageData.map((data) => [data.name, data]));

	const artifacts = new Map<string, string>();

	async function addArtifact(packageName: string): Promise<void> {
		const packageData = packages.get(packageName);
		if (!packageData) {
			throw new Error(`Workspace package not found: ${packageName}`);
		}

		await Promise.all(
			Object.entries({
				...packageData.dependencies,
				...packageData.optionalDependencies,
			})
				.filter(([, version]) => version.startsWith("workspace:"))
				.map(async ([dependencyName]) => {
					await addArtifact(dependencyName);
				}),
		);

		const artifactPath = path.join(
			rootPath,
			`${packageData.name.replace("@", "").replace("/", "-")}-${packageData.version}.tgz`,
		);

		try {
			await fs.access(artifactPath);
		} catch {
			throw new Error(
				`Missing packed Flint artifact: ${artifactPath}\nRun: ${packCommand}`,
			);
		}

		artifacts.set(packageName, artifactPath);
	}

	await Promise.all(packageNames.map(addArtifact));

	return new Map(
		[...artifacts].toSorted(([left], [right]) => left.localeCompare(right)),
	);
}
