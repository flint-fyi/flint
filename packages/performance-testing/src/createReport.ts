import { calculateDelta } from "./calculateDelta.ts";
import { selectComparedRules } from "./creators/files/rules.ts";
import type { Measurement, MemoryMeasurement } from "./measureVariant.ts";
import { createComparison, type Comparison } from "./options.ts";
import type { MeasuredCase, Results } from "./results.ts";
import type { Summary } from "./summarize.ts";

/** How many cores unrelated work can keep busy before there's a warning. */
export const busyCoresThreshold = 1.5;

/** How many samples a run needs for its peak memory to be trusted. */
const leastSamples = 8;

interface Metric {
	format: (measurement: Measurement, mostRuns: number) => string;
	getSummary: (measurement: Measurement) => Summary | undefined;
	heading: string;
}

const integerFormat = new Intl.NumberFormat("en", { maximumFractionDigits: 0 });

const metrics: Metric[] = [
	{
		format: ({ time }, mostRuns) => {
			const runs = time.seconds.length;
			return `${formatTime(time)}${runs === mostRuns ? "" : ` (${runs})`}`;
		},
		getSummary: ({ time }) => time,
		heading: "time",
	},
	{
		format: ({ memory }) => (memory ? formatMemory(memory) : "unavailable"),
		getSummary: ({ memory }) => memory,
		heading: "peak memory",
	},
];

/**
 * Creates Markdown that can be pasted into a pull request description.
 * @throws If a requested reference wasn't measured.
 */
export function createReport(
	results: Results,
	requestedReferences: readonly string[] | undefined,
): string {
	const measured = [...results.cases, ...results.scenarios];
	const comparison = createComparison(
		getVariantNames(measured, results.variants),
		requestedReferences,
	);
	const measurements = measured.flatMap(({ variants }) =>
		Object.values(variants).filter((variant) => typeof variant === "object"),
	);
	const runCounts = new Set(
		measurements.map(({ time }) => time.seconds.length),
	);
	const mostRuns = Math.max(0, ...runCounts);
	const memoryRuns = [
		...new Set(
			measurements.flatMap(({ memory }) => memory?.peaks.length ?? []),
		),
	].toSorted((left, right) => left - right);

	return [
		`Each time is the mean of ${mostRuns} run${mostRuns === 1 ? "" : "s"}${runCounts.size > 1 ? ", or of the number in parentheses" : ""}.`,
		`Peak memory is summed across every process of the linter, with the mean for each name in parentheses, from separate runs (${memoryRuns.join(" or ") || "none"}).`,
		...createSection(
			["files", "rules"],
			results.cases,
			mostRuns,
			comparison,
			results.variants,
		),
		...createSection(
			["scenario"],
			results.scenarios,
			mostRuns,
			comparison,
			results.variants,
		),
		...createReportDifferences(measured, results.variants),
		...createList("Warnings", [
			...results.warnings,
			...measured.flatMap(findWarnings),
		]),
		...createList("Environment", [
			...results.machine,
			...results.checkouts,
			...Object.entries(results.versions).map(
				([workspace, versions]) =>
					`${workspace}: ${versions.map((version) => `\`${version}\``).join(", ")}`,
			),
		]),
	].join("\n\n");
}

export function formatMemory(memory: MemoryMeasurement): string {
	const names = new Set(
		memory.peaks.flatMap((peak) => peak.map(({ name }) => name)),
	);
	const parts = Array.from(
		names,
		(name) =>
			`${name} ${formatMebibytes(
				memory.peaks
					.flat()
					.filter((process) => process.name === name)
					.reduce((sum, { bytes }) => sum + bytes, 0) / memory.peaks.length,
			)}`,
	);

	return `${formatSummary(memory, (bytes) => `${formatMebibytes(bytes)} MiB`)}${
		parts.length > 1 ? ` (${parts.join(" + ")})` : ""
	}`;
}

export function formatTime(time: Summary): string {
	return formatSummary(
		time,
		time.mean < 1
			? (seconds) => `${Math.round(seconds * 1000)} ms`
			: (seconds) => `${seconds.toFixed(2)} s`,
	);
}

function countByFlintRule(
	{ reports, ruleCount }: Measurement,
	rules: string | undefined,
): Map<string, number> {
	const compared = rules === undefined ? [] : selectComparedRules(rules);

	return new Map(
		Object.entries(
			// Which rules run is only known in advance for named sets of rules.
			rules === undefined && ruleCount !== undefined
				? { ...reports, "(rules run)": ruleCount }
				: reports,
		)
			.map(([rule, count]): [string, number] => [
				compared.find(({ eslint, oxlint }) => [eslint, oxlint].includes(rule))
					?.flint ?? rule.replace(/^ts\//, ""),
				count,
			])
			.toSorted(([left], [right]) => left.localeCompare(right)),
	);
}

function createList(heading: string, items: readonly string[]): string[] {
	return items.length
		? [`### ${heading}`, items.map((item) => `- ${item}`).join("\n")]
		: [];
}

/**
 * Lists rules that variants disagreed on, as they can't have done equal work.
 */
function createReportDifferences(
	measured: readonly MeasuredCase[],
	planned: readonly string[] | undefined,
): string[] {
	const names = getVariantNames(measured, planned);
	const rows = measured.flatMap(({ labels, rules, variants }) => {
		const counts = names.map((name) => {
			const measurement = variants[name];
			return typeof measurement === "object"
				? countByFlintRule(measurement, rules)
				: undefined;
		});
		const reported = new Set(
			counts.flatMap((count) => [...(count?.keys() ?? [])]),
		);

		return [...reported].toSorted().flatMap((rule) => {
			const values = counts.map((count) => count && (count.get(rule) ?? 0));
			return new Set(values.filter((value) => value !== undefined)).size > 1
				? [
						[
							labels.join(" / "),
							rule,
							...values.map((value) => value?.toString() ?? ""),
						],
					]
				: [];
		});
	});

	return rows.length
		? [
				"### Differing reports",
				createTable([["case", "rule", ...names], ...rows]),
			]
		: [];
}

function createSection(
	headings: string[],
	measured: readonly MeasuredCase[],
	mostRuns: number,
	{ candidate = "", references }: Comparison,
	planned: readonly string[] | undefined,
): string[] {
	const names = getVariantNames(measured, planned);
	const compared = names.includes(candidate)
		? references.filter((name) => names.includes(name))
		: [];
	const differing = measured.some((row) =>
		compared.some((name) => hasDifferentReports(row, candidate, name)),
	);

	return measured.length
		? [
				...metrics.map((metric) =>
					createTable([
						[
							...headings,
							...names.map((name) => `${name} ${metric.heading}`),
							...compared.map((name) => `Δ ${candidate} vs ${name}`),
						],
						...measured.map((row) => [
							...row.labels,
							...names.map((name) => {
								const variant = row.variants[name];
								return typeof variant === "object"
									? metric.format(variant, mostRuns)
									: variant === undefined
										? ""
										: "failed";
							}),
							...compared.map((name) =>
								formatDelta(row, candidate, name, metric),
							),
						]),
					]),
				),
				...(differing
					? ["\\* These reported different problems, as listed below."]
					: []),
			]
		: [];
}

function createTable([headings = [], ...rows]: string[][]): string {
	return [headings, headings.map(() => "---"), ...rows]
		.map((cells) => `| ${cells.join(" | ")} |`)
		.join("\n");
}

function findWarnings({ labels, variants }: MeasuredCase): string[] {
	const measurements = Object.values(variants).filter(
		(variant) => typeof variant === "object",
	);
	const unreported =
		measurements.length &&
		measurements.every(({ reports }) => !Object.keys(reports).length);

	return [
		...(unreported
			? [
					`Nothing was reported in ${labels.join(" / ")}, so nothing shows that its rules worked.`,
				]
			: []),
		...Object.entries(variants).flatMap(([name, variant]) => {
			const prefix = `${name} in ${labels.join(" / ")}`;
			if (typeof variant === "string") {
				return [
					`${prefix} failed: ${variant.replaceAll(/\s+/g, " ").slice(0, 300)}`,
				];
			}

			const { backgroundCores, memory } = variant;
			const warnings: string[] = [];

			if (backgroundCores > busyCoresThreshold) {
				warnings.push(
					`${prefix} was timed while other work kept ${backgroundCores.toFixed(1)} cores busy.`,
				);
			}

			const { exact = 0, sampled = 0 } = memory?.largestProcessBytes ?? {};
			if (sampled < exact * 0.95) {
				warnings.push(
					`${prefix} had a process that used ${formatMebibytes(exact)} MiB, of which sampling only saw ${formatMebibytes(sampled)} MiB.`,
				);
			}

			const fewestSamples = Math.min(...(memory?.samples ?? []));
			if (fewestSamples < leastSamples) {
				warnings.push(
					`${prefix} only had its memory sampled ${fewestSamples} times in a run, so it could have used more.`,
				);
			}

			if (memory?.missedProcesses.length) {
				warnings.push(
					`${prefix} used more memory than listed, because sampling missed ${memory.missedProcesses.join(", ")} in at least one run.`,
				);
			}

			return warnings;
		}),
	];
}

function formatDelta(
	row: MeasuredCase,
	candidate: string,
	reference: string,
	{ getSummary }: Metric,
): string {
	const [measured, baseline] = [candidate, reference].map((name) => {
		const variant = row.variants[name];
		return typeof variant === "object" ? getSummary(variant) : undefined;
	});

	if (!measured || !baseline) {
		return "";
	}

	return `${calculateDelta(baseline.mean, measured.mean)}${
		hasDifferentReports(row, candidate, reference) ? "\\*" : ""
	}`;
}

function formatMebibytes(bytes: number): string {
	return integerFormat.format(bytes / 1024 ** 2);
}

function formatSummary(
	{ mean, standardDeviation }: Summary,
	format: (value: number) => string,
): string {
	return `${format(mean)}${
		standardDeviation === undefined ? "" : ` ± ${format(standardDeviation)}`
	}`;
}

function getVariantNames(
	measured: readonly MeasuredCase[],
	planned: readonly string[] = [],
): string[] {
	const names = new Set(
		measured.flatMap(({ variants }) => Object.keys(variants)),
	);

	return [...new Set([...planned, ...names])].filter((name) => names.has(name));
}

function hasDifferentReports(
	{ rules, variants }: MeasuredCase,
	...names: [string, string]
): boolean {
	const [first, second] = names.map((name) => {
		const variant = variants[name];
		return typeof variant === "object"
			? JSON.stringify([...countByFlintRule(variant, rules)])
			: undefined;
	});

	return first !== undefined && second !== undefined && first !== second;
}
