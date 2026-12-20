import fs from "node:fs/promises";

import { createReport } from "./createReport.ts";
import { currentCheckout, parseReportOptions } from "./options.ts";
import type { Results } from "./results.ts";

const { path: resultsPath, references } = parseReportOptions(
	process.argv.slice(2),
);
const results = JSON.parse(
	(await fs.readFile(resultsPath)).toString(),
) as Results;

console.log(
	createReport(results, {
		candidate: currentCheckout.name,
		references: references ?? [
			...new Set(
				[...results.cases, ...results.scenarios].flatMap(({ variants }) =>
					Object.keys(variants),
				),
			),
		],
	}),
);
