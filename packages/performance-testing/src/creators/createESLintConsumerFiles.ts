import fs from "node:fs/promises";
import path from "node:path";

import type { ConsumerFiles } from "./createConsumerFiles.ts";

// Only the generated consumer depends on tsrs, so no catalog entry sets this.
const tsrsVersion = "7.1.0";

const packageDirectory = path.resolve(import.meta.dirname, "../..");

/**
 * ESLint gets a consumer of its own because typescript-eslint's tsgo backend
 * only loads TypeScript from a package named `@typescript/native`.
 */
export async function createESLintConsumerFiles(
	rootPath: string,
): Promise<ConsumerFiles> {
	const [
		eslint,
		importPlugin,
		regexpPlugin,
		unicornPlugin,
		typescriptESLint,
		typescript,
		native,
	] = await Promise.all([
		describeInstalled(packageDirectory, "eslint"),
		describeInstalled(packageDirectory, "eslint-plugin-import"),
		describeInstalled(packageDirectory, "eslint-plugin-regexp"),
		describeInstalled(packageDirectory, "eslint-plugin-unicorn"),
		describeInstalled(packageDirectory, "typescript-eslint"),
		describeInstalled(rootPath, "typescript"),
		describeInstalled(rootPath, "typescript-native"),
	]);

	return {
		packageFile: {
			dependencies: {
				"@typescript/native": native,
				eslint,
				"eslint-plugin-import": importPlugin,
				"eslint-plugin-regexp": regexpPlugin,
				"eslint-plugin-unicorn": unicornPlugin,
				tsrs: tsrsVersion,
				typescript,
				"typescript-eslint": typescriptESLint,
			},
			name: "@flint.fyi/performance-testing-cases-eslint",
			private: true,
			type: "module",
		},
		workspaceFile: {},
	};
}

async function describeInstalled(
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
