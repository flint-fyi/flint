import path from "node:path";
import { parseArgs } from "node:util";

import { selectComparedRules } from "./creators/files/rules.ts";
import { defaultTestCases } from "./testCases.ts";

export interface Comparison {
	/** The variant whose change against each reference is shown. */
	candidate: string | undefined;

	references: string[];
}

export interface FlintCheckout {
	name: string;
	path: string;
}

export interface GenerateOptions {
	checkouts: FlintCheckout[];
	files: number[];
	rules: string[];
}

export interface MeasureCommandOptions {
	files: number[] | undefined;
	memoryRuns: number | undefined;
	references: string[] | undefined;
	rules: string[] | undefined;
	runs: number | undefined;
	scenarios: string[] | undefined;
	variants: string[] | undefined;
}

export interface ReportCommandOptions {
	path: string;
	references: string[] | undefined;
}

/** The checkout that this package is in. */
export const currentCheckout: FlintCheckout = {
	name: "flint",
	path: path.resolve(import.meta.dirname, "../../.."),
};

/**
 * Compares this checkout, or failing that the last variant, against the others.
 * @throws If a requested reference wasn't measured.
 */
export function createComparison(
	variantNames: readonly string[],
	requested: readonly string[] | undefined,
): Comparison {
	const candidate = variantNames.includes(currentCheckout.name)
		? currentCheckout.name
		: variantNames.at(-1);

	return {
		candidate,
		references: selectRequested(
			variantNames.filter((name) => name !== candidate),
			requested,
			"--references",
			(name) => name,
		),
	};
}

export function parseGenerateOptions(
	commandArguments: readonly string[],
): GenerateOptions {
	const { values } = parseArgs({
		args: [...commandArguments],
		options: {
			files: { type: "string" },
			flint: { default: [], multiple: true, type: "string" },
			rules: { type: "string" },
		},
	});
	const rules = parseList(values.rules) ?? defaultTestCases.rules;
	for (const ruleSet of rules) {
		selectComparedRules(ruleSet);
	}

	const checkouts = [currentCheckout, ...values.flint.map(parseCheckout)];

	// Labels name directories, which macOS and Windows don't tell apart by case.
	if (
		new Set(checkouts.map(({ name }) => name.toLowerCase())).size !==
		checkouts.length
	) {
		throw new Error("Each --flint needs its own label.");
	}

	return {
		checkouts,
		files: parseList(values.files)?.map(parseCount) ?? defaultTestCases.files,
		rules,
	};
}

export function parseMeasureOptions(
	commandArguments: readonly string[],
): MeasureCommandOptions {
	const { values } = parseArgs({
		args: [...commandArguments],
		options: {
			files: { type: "string" },
			"memory-runs": { type: "string" },
			references: { type: "string" },
			rules: { type: "string" },
			runs: { type: "string" },
			scenarios: { type: "string" },
			variants: { type: "string" },
		},
	});

	return {
		files: parseList(values.files)?.map(parseCount),
		memoryRuns: parseOptionalCount(values["memory-runs"]),
		references: parseList(values.references),
		rules: parseList(values.rules),
		runs: parseOptionalCount(values.runs),
		scenarios: parseList(values.scenarios),
		variants: parseList(values.variants),
	};
}

export function parseReportOptions(
	commandArguments: readonly string[],
): ReportCommandOptions {
	const { positionals, values } = parseArgs({
		allowPositionals: true,
		args: [...commandArguments],
		options: { references: { type: "string" } },
	});

	const [resultsPath, ...extra] = positionals;
	if (resultsPath === undefined || extra.length) {
		throw new Error("Expected the path of one results file.");
	}

	return { path: resultsPath, references: parseList(values.references) };
}

/**
 * Keeps the available items that were asked for, in their original order.
 * @throws If something that was asked for isn't available.
 */
export function selectRequested<T>(
	available: readonly T[],
	requested: readonly string[] | undefined,
	kind: string,
	getName: (item: T) => string,
): T[] {
	const names = available.map(getName);
	const unknown = requested?.filter((name) => !names.includes(name)) ?? [];

	if (unknown.length) {
		throw new Error(
			`Unknown ${kind}: ${unknown.join(", ")}. Available: ${names.join(", ")}.`,
		);
	}

	return available.filter((item) => requested?.includes(getName(item)) ?? true);
}

function parseCheckout(value: string): FlintCheckout {
	const separator = value.indexOf("=");
	const checkoutPath = value.slice(separator + 1);
	const label = value.slice(0, Math.max(0, separator));
	if (!/^[\w.-]+$/.test(label) || !checkoutPath) {
		throw new Error(`Expected --flint label=path, not: ${value}`);
	}

	return {
		name: `${currentCheckout.name}@${label}`,
		path: path.resolve(checkoutPath),
	};
}

function parseCount(value: string): number {
	if (!/^[1-9]\d*$/.test(value)) {
		throw new Error(`Expected a positive whole number, not: ${value}`);
	}

	return Number(value);
}

function parseList(value: string | undefined): string[] | undefined {
	if (value === undefined) {
		return undefined;
	}

	return value === "none" ? [] : [...new Set(value.split(","))];
}

function parseOptionalCount(value: string | undefined): number | undefined {
	return value === undefined ? undefined : parseCount(value);
}
