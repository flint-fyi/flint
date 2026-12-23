import { constants } from "node:fs";
import fs from "node:fs/promises";
import path from "node:path";

import { debugForFile } from "debug-for-file";

import { createTestCaseSlug } from "./createTestCaseSlug.ts";
import { createPackageFile } from "./creators/files/createPackageFile.ts";
import { writeCaseFiles } from "./creators/writeCaseFiles.ts";
import { describeCheckout } from "./describeCheckout.ts";
import { getFlintArtifacts } from "./getFlintArtifacts.ts";
import { readVersions, writeManifest, type Manifest } from "./manifest.ts";
import {
	createNativeScenarioFiles,
	getScenarioDirectory,
	nativeScenarios,
} from "./nativeScenarios.ts";
import {
	currentCheckout,
	parseGenerateOptions,
	type FlintCheckout,
} from "./options.ts";
import {
	prepareConsumer,
	prepareESLintConsumer,
	prepareOxlintConsumer,
} from "./prepareConsumer.ts";
import { testCasesPath, type TestCase } from "./testCases.ts";
import { eslintWorkspace, oxlintWorkspace } from "./variants.ts";
import { writeFile } from "./writing/writeFile.ts";
import { writeStructure } from "./writing/writeStructure.ts";

const log = debugForFile(import.meta.url);

const embeddedLanguages = ["astro", "svelte", "vue"] as const;

async function createCase(
	testCase: TestCase,
	[firstWorkspace = "", ...otherWorkspaces]: readonly string[],
): Promise<void> {
	const testCaseSlug = createTestCaseSlug(testCase);
	const directory = path.join(firstWorkspace, testCaseSlug);

	log(`Populating ${testCaseSlug}...`);

	await fs.mkdir(path.join(directory, "src"), { recursive: true });
	await writeFile(
		directory,
		"package.json",
		createPackageFile(testCase),
		"json",
	);

	log("Created", await writeCaseFiles(testCase, directory), "files");

	for (const workspace of otherWorkspaces) {
		await fs.cp(directory, path.join(workspace, testCaseSlug), {
			mode: constants.COPYFILE_FICLONE,
			recursive: true,
		});
	}
}

async function prepareCheckout(
	checkout: FlintCheckout,
	workspace: string,
): Promise<Manifest["checkouts"][number]> {
	const languages: string[] = [];
	for (const language of embeddedLanguages) {
		try {
			await getFlintArtifacts(checkout.path, [`@flint.fyi/${language}`]);
			languages.push(language);
		} catch (error) {
			console.warn(
				`Skipping ${language} for ${checkout.name}: ${(error as Error).message}`,
			);
		}
	}

	const packageNames = [
		...languages.map((language) => `@flint.fyi/${language}`),
		"flint",
	];
	const artifacts = await getFlintArtifacts(checkout.path, packageNames);
	await prepareConsumer(checkout.path, path.resolve(workspace), packageNames);

	const scenarios = nativeScenarios.filter(
		({ language }) => language === "typescript" || languages.includes(language),
	);
	for (const scenario of scenarios) {
		await writeStructure(
			path.join(workspace, getScenarioDirectory(scenario)),
			createNativeScenarioFiles(scenario),
		);
	}

	return {
		...(await describeCheckout(checkout, artifacts)),
		artifacts: Object.fromEntries(artifacts),
		path: checkout.path,
		scenarios: scenarios.map(({ slug }) => slug),
	};
}

const { checkouts, files, rules } = parseGenerateOptions(process.argv.slice(2));

await fs.rm(testCasesPath, { force: true, recursive: true });

const eslintPath = path.join(testCasesPath, eslintWorkspace);
await prepareESLintConsumer(currentCheckout.path, path.resolve(eslintPath));

const oxlintPath = path.join(testCasesPath, oxlintWorkspace);
await prepareOxlintConsumer(path.resolve(oxlintPath));

const versions: Manifest["versions"] = {
	[eslintWorkspace]: await readVersions(eslintPath),
	[oxlintWorkspace]: await readVersions(oxlintPath),
};
const described: Manifest["checkouts"] = [];
const workspaces = [eslintPath, oxlintPath];

for (const checkout of checkouts) {
	const workspace = path.join(testCasesPath, checkout.name);
	described.push(await prepareCheckout(checkout, workspace));
	versions[checkout.name] = await readVersions(workspace);
	workspaces.push(workspace);
}

for (const fileCount of files) {
	for (const ruleSet of rules) {
		await createCase({ files: fileCount, rules: ruleSet }, workspaces);
	}
}

await writeManifest({ checkouts: described, files, rules, versions });

log("Seeded cases.");
