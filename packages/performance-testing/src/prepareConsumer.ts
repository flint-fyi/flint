import fs from "node:fs/promises";
import path from "node:path";

import { execa } from "execa";

import {
	createConsumerFiles,
	type ConsumerFiles,
} from "./creators/createConsumerFiles.ts";
import { createESLintConsumerFiles } from "./creators/createESLintConsumerFiles.ts";
import { createOxlintConsumerFiles } from "./creators/createOxlintConsumerFiles.ts";
import { getFlintArtifacts } from "./getFlintArtifacts.ts";

export async function prepareConsumer(
	rootPath: string,
	testCasesPath: string,
	packageNames: readonly string[] = ["flint"],
): Promise<void> {
	await installConsumer(
		testCasesPath,
		createConsumerFiles(
			await getFlintArtifacts(rootPath, packageNames),
			testCasesPath,
			packageNames,
		),
	);
}

/**
 * Installs ESLint with the versions this repository uses, along with both
 * packages that typescript-eslint's experimental backends need.
 */
export async function prepareESLintConsumer(
	rootPath: string,
	testCasesPath: string,
): Promise<void> {
	await installConsumer(
		testCasesPath,
		await createESLintConsumerFiles(rootPath),
	);
}

/**
 * Installs Oxlint with the version this repository uses, along with the
 * separate program that runs its type-aware rules.
 */
export async function prepareOxlintConsumer(
	testCasesPath: string,
): Promise<void> {
	await installConsumer(testCasesPath, await createOxlintConsumerFiles());
}

async function installConsumer(
	testCasesPath: string,
	{ packageFile, workspaceFile }: ConsumerFiles,
): Promise<void> {
	await fs.mkdir(testCasesPath, { recursive: true });
	await fs.writeFile(
		path.join(testCasesPath, "package.json"),
		`${JSON.stringify(packageFile, undefined, "\t")}\n`,
	);
	await fs.writeFile(
		path.join(testCasesPath, "pnpm-workspace.yaml"),
		`${JSON.stringify(workspaceFile, undefined, "\t")}\n`,
	);
	await execa("pnpm", ["install", "--dir", testCasesPath]);
}
