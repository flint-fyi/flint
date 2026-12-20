import fs from "node:fs/promises";
import path from "node:path";

import { createEnvironment } from "./createEnvironment.ts";
import { createLinterCommand } from "./createLinterCommand.ts";
import {
	busyCoresThreshold,
	createReport,
	formatMemory,
	formatTime,
} from "./createReport.ts";
import { createTestCaseSlug } from "./createTestCaseSlug.ts";
import { countCaseFiles } from "./creators/createCaseFiles.ts";
import {
	findRulesWithoutOxlint,
	selectComparedRules,
} from "./creators/files/rules.ts";
import { findStaleness } from "./describeCheckout.ts";
import { countBusyCores, describeMachine } from "./describeMachine.ts";
import { readManifest } from "./manifest.ts";
import { measureVariant, type Measurement } from "./measureVariant.ts";
import {
	countNativeScenarioFiles,
	getScenarioDirectory,
	nativeCacheLocation,
	nativeScenarios,
	type NativeScenario,
} from "./nativeScenarios.ts";
import {
	createComparison,
	parseMeasureOptions,
	selectRequested,
} from "./options.ts";
import { quoteCommand } from "./quoteCommand.ts";
import type { MeasuredCase, Results } from "./results.ts";
import { testCasesPath } from "./testCases.ts";
import { createVariants, type Variant } from "./variants.ts";

interface PlannedCase {
	directory: string;
	files: number;
	prepare?: ((flint: string) => string) | undefined;
	row: Omit<MeasuredCase, "variants">;
	ruleCount: number | undefined;
	variants: Variant[];
}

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

const plannedCases = files.flatMap((fileCount) =>
	rules.map((ruleSet) => planCase(fileCount, ruleSet)),
);
const plannedScenarios = scenarios.map(planScenario).filter((planned) => {
	if (!planned.variants.length && options.scenarios) {
		throw new Error(
			`No selected variant has the packages for ${planned.directory}.`,
		);
	}

	return planned.variants.length;
});
const plannedVariants = new Set(
	[...plannedCases, ...plannedScenarios].flatMap((planned) => planned.variants),
);

// Fails before measuring anything when a reference won't be measured.
createComparison(
	Array.from(plannedVariants, ({ name }) => name),
	options.references,
);

function findUnequalRuleSets(): string[] {
	if (variants.every(({ linter }) => linter !== "oxlint")) {
		return [];
	}

	return [...new Set(plannedCases.map(({ row }) => row.rules))].flatMap(
		(ruleSet = "") => {
			const missing = findRulesWithoutOxlint(ruleSet).length;
			return missing
				? [
						`oxlint wasn't measured with ${ruleSet}, because it has no equivalent for ${missing} of its ${selectComparedRules(ruleSet).length} rules.`,
					]
				: [];
		},
	);
}

async function measure(
	variant: Variant,
	{ directory, files, prepare, ruleCount }: PlannedCase,
): Promise<Measurement | string> {
	const workspacePath = path.join(testCasesPath, variant.workspace);
	const command = await createLinterCommand(
		variant.linter,
		workspacePath,
		prepare && nativeCacheLocation,
	);

	console.log(`Measuring ${variant.name} in ${directory}...`);

	try {
		const measurement = await measureVariant(command, {
			childNames: variant.childNames,
			cwd: path.join(workspacePath, directory),
			environment: createEnvironment(variant, process.env),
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

async function measureInto(
	measured: MeasuredCase[],
	planned: PlannedCase,
): Promise<void> {
	const entry: MeasuredCase = { ...planned.row, variants: {} };
	measured.push(entry);

	// Measurements run one at a time: linters sharing the machine would
	// contend for CPU and report times that say nothing about either.
	for (const variant of planned.variants) {
		entry.variants[variant.name] = await measure(variant, planned);

		// Saving after each measurement keeps an interrupted session's results.
		await fs.writeFile(
			outputPath,
			`${JSON.stringify(results, undefined, "\t")}\n`,
		);
	}
}

function planCase(fileCount: number, ruleSet: string): PlannedCase {
	const testCase = { files: fileCount, rules: ruleSet };
	const createdFiles = countCaseFiles(testCase);
	const ruleCount = selectComparedRules(ruleSet).length;
	const missing = findRulesWithoutOxlint(ruleSet).length;
	const ableVariants = variants.filter(
		({ linter }) => linter !== "oxlint" || !missing,
	);

	if (!ableVariants.length) {
		throw new Error(`No selected variant has each of the ${ruleSet} rules.`);
	}

	return {
		directory: createTestCaseSlug(testCase),
		files: createdFiles,
		row: {
			labels: [
				createdFiles.toString(),
				ruleSet === ruleCount.toString()
					? ruleSet
					: `${ruleSet} (${ruleCount})`,
			],
			rules: ruleSet,
		},
		ruleCount,
		variants: ableVariants,
	};
}

function planScenario(scenario: NativeScenario): PlannedCase {
	const ruleSet =
		scenario.language === "typescript" ? scenario.rules.toString() : undefined;

	return {
		directory: getScenarioDirectory(scenario),
		files: countNativeScenarioFiles(scenario),
		prepare: scenario.prepare,
		row: { labels: [scenario.label], rules: ruleSet },
		ruleCount:
			ruleSet === undefined ? undefined : selectComparedRules(ruleSet).length,
		variants: variants.filter(({ name }) =>
			manifest.checkouts.some(
				(checkout) =>
					checkout.name === name && checkout.scenarios.includes(scenario.slug),
			),
		),
	};
}

const measuredCheckouts = manifest.checkouts.filter((checkout) =>
	plannedVariants.values().some(({ name }) => name === checkout.name),
);

const results: Results = {
	cases: [],
	checkouts: measuredCheckouts.map(
		({ branch, commit, name, uncommittedChanges }) =>
			`${name}: ${commit.slice(0, 9)}${branch && ` on ${branch}`}${uncommittedChanges ? ", with uncommitted changes" : ""}`,
	),
	machine: await describeMachine(),
	scenarios: [],
	versions: Object.fromEntries(
		Object.entries(manifest.versions).filter(([name]) =>
			plannedVariants.values().some(({ workspace }) => workspace === name),
		),
	),
	warnings: [
		...(await Promise.all(measuredCheckouts.map(findStaleness))).flat(),
		...findUnequalRuleSets(),
	],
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

for (const planned of plannedCases) {
	await measureInto(results.cases, planned);
}

for (const planned of plannedScenarios) {
	await measureInto(results.scenarios, planned);
}

const report = createReport(results, options.references);

await fs.writeFile(outputPath.replace(/json$/, "md"), `${report}\n`);
console.log(`\n${report}\n\nSaved to ${outputPath}`);
