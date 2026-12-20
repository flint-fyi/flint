import fs from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";

import {
	busyCoresThreshold,
	createReport,
	formatMemory,
	formatTime,
} from "./createReport.ts";
import { createTestCaseSlug } from "./createTestCaseSlug.ts";
import { countCaseFiles } from "./creators/createCaseFiles.ts";
import { selectComparedRules } from "./creators/files/rules.ts";
import { countBusyCores, describeMachine } from "./describeMachine.ts";
import { readManifest } from "./manifest.ts";
import { measureVariant, type Measurement } from "./measureVariant.ts";
import {
	countNativeScenarioFiles,
	getScenarioDirectory,
	nativeCacheLocation,
	nativeScenarios,
} from "./nativeScenarios.ts";
import {
	currentCheckout,
	parseMeasureOptions,
	selectRequested,
} from "./options.ts";
import { quoteCommand, type Command } from "./quoteCommand.ts";
import { resolveLinterCommand } from "./resolveLinterCommand.ts";
import type { MeasuredCase, Results } from "./results.ts";
import { testCasesPath } from "./testCases.ts";
import { createVariants, type Variant } from "./variants.ts";

interface Scenario {
	directory: string;
	files: number;
	prepare?: ((flint: string) => string) | undefined;
	ruleCount: number | undefined;
}

// These change what a linter does or prints, so a shell that happens to set
// them would change what is measured.
const clearedEnvironment = new Set([
	"CI",
	"DEBUG",
	"FORCE_COLOR",
	"GITHUB_ACTIONS",
	"NODE_COMPILE_CACHE",
	"NODE_DISABLE_COMPILE_CACHE",
	"NODE_OPTIONS",
	"TIMING",
	"TSESTREE_SINGLE_RUN",
	"TYPESCRIPT_ESLINT_PROJECT_SERVICE",
]);

const resultsPath = "results";

const options = parseMeasureOptions(process.argv.slice(2));
const manifest = await readManifest();
const files = selectRequested(
	manifest.files,
	options.files?.map(String),
	"--files",
	String,
);
const rules = selectRequested(
	manifest.rules,
	options.rules,
	"--rules",
	(ruleSet) => ruleSet,
);
const scenarios = selectRequested(
	nativeScenarios,
	options.scenarios,
	"--scenarios",
	({ slug }) => slug,
);
const availableVariants = createVariants(
	manifest.checkouts.map(({ name }) => name),
);
const variants = selectRequested(
	availableVariants,
	options.variants ??
		availableVariants.flatMap(({ name, optional }) => (optional ? [] : name)),
	"--variants",
	({ name }) => name,
);
const references = selectRequested(
	variants.filter(({ name }) => name !== currentCheckout.name),
	options.references,
	"--references",
	({ name }) => name,
).map(({ name }) => name);

async function createCommand(
	{ linter, workspace }: Variant,
	flintArguments: readonly string[],
): Promise<Command> {
	const command = await resolveLinterCommand(
		linter,
		createRequire(
			path.resolve(testCasesPath, workspace, "package.json"),
		).resolve(`${linter}/package.json`),
	);

	return linter === "eslint"
		? command
		: [
				...command,
				...flintArguments,
				"--skip-formatting",
				"--skip-language-reports",
			];
}

async function measure(
	variant: Variant,
	{ directory, files, prepare, ruleCount }: Scenario,
): Promise<Measurement | string> {
	// --cache-ignore stops repeated runs from measuring a warm Flint cache
	// against ESLint runs that have none.
	const command = await createCommand(
		variant,
		prepare ? ["--cache-location", nativeCacheLocation] : ["--cache-ignore"],
	);

	console.log(`Measuring ${variant.name} in ${directory}...`);

	try {
		const measurement = await measureVariant(command, {
			childNames: variant.childNames,
			cwd: path.join(testCasesPath, variant.workspace, directory),
			environment: {
				...Object.fromEntries(
					Object.entries(process.env).filter(
						([name]) => !clearedEnvironment.has(name),
					),
				),
				...variant.environment,
			},
			files,
			linter: variant.linter,
			memoryRuns: options.memoryRuns,
			prepare: prepare?.(quoteCommand(command)),
			ruleCount,
			runs: options.runs,
		});

		console.log(
			`\t${formatTime(measurement.time)}, ${measurement.memory ? formatMemory(measurement.memory) : "memory unavailable"}`,
		);

		return measurement;
	} catch (error) {
		console.error(`\tFailed: ${(error as Error).message}`);
		return (error as Error).message;
	}
}

const results: Results = {
	cases: [],
	checkouts: manifest.checkouts.map(
		({ branch, commit, name, uncommittedChanges }) =>
			`${name}: ${commit.slice(0, 9)}${branch && ` on ${branch}`}${uncommittedChanges ? ", with uncommitted changes" : ""}`,
	),
	machine: await describeMachine(),
	scenarios: [],
	versions: manifest.versions,
	warnings: manifest.checkouts
		.filter(({ movedSincePacking }) => movedSincePacking)
		.map(
			({ name }) =>
				`${name} moved to another commit after it was last packed, so its packages may be older than the commit listed below.`,
		),
};

const busyCores = await countBusyCores();
if (busyCores > busyCoresThreshold) {
	results.warnings.push(
		`Other work kept ${busyCores.toFixed(1)} cores busy before measuring started.`,
	);
}

for (const warning of results.warnings) {
	console.warn(`Warning: ${warning}`);
}

await fs.mkdir(resultsPath, { recursive: true });
const outputPath = path.join(
	resultsPath,
	`${new Date().toISOString().replaceAll(":", "-")}.json`,
);

// Saving after each measurement keeps an interrupted session's results.
async function measureInto(
	measured: MeasuredCase[],
	row: Omit<MeasuredCase, "variants">,
	scenario: Scenario,
	measuredVariants: readonly Variant[],
): Promise<void> {
	const entry: MeasuredCase = { ...row, variants: {} };
	measured.push(entry);

	// Measurements run one at a time: linters sharing the machine would
	// contend for CPU and report times that say nothing about either.
	for (const variant of measuredVariants) {
		entry.variants[variant.name] = await measure(variant, scenario);
		await fs.writeFile(
			outputPath,
			`${JSON.stringify(results, undefined, "\t")}\n`,
		);
	}
}

for (const fileCount of files) {
	for (const ruleSet of rules) {
		const testCase = { files: fileCount, rules: ruleSet };
		const createdFiles = countCaseFiles(testCase);
		const ruleCount = selectComparedRules(ruleSet).length;

		await measureInto(
			results.cases,
			{
				labels: [
					createdFiles.toString(),
					ruleSet === ruleCount.toString()
						? ruleSet
						: `${ruleSet} (${ruleCount})`,
				],
				rules: ruleSet,
			},
			{
				directory: createTestCaseSlug(testCase),
				files: createdFiles,
				ruleCount,
			},
			variants,
		);
	}
}

for (const scenario of scenarios) {
	const scenarioVariants = variants.filter(({ name }) =>
		manifest.checkouts.some(
			(checkout) =>
				checkout.name === name && checkout.scenarios.includes(scenario.slug),
		),
	);
	if (!scenarioVariants.length) {
		continue;
	}

	const ruleSet =
		scenario.language === "typescript" ? scenario.rules.toString() : undefined;

	await measureInto(
		results.scenarios,
		{ labels: [scenario.label], rules: ruleSet },
		{
			directory: getScenarioDirectory(scenario),
			files: countNativeScenarioFiles(scenario),
			prepare: scenario.prepare,
			ruleCount:
				ruleSet === undefined ? undefined : selectComparedRules(ruleSet).length,
		},
		scenarioVariants,
	);
}

const report = createReport(results, {
	candidate: currentCheckout.name,
	references,
});

await fs.writeFile(outputPath.replace(/json$/, "md"), `${report}\n`);
console.log(`\n${report}\n\nSaved to ${outputPath}`);
