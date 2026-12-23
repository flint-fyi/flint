import fs from "node:fs/promises";
import path from "node:path";

import z from "zod/v4";

import { jsonCodec } from "@flint.fyi/core";

import type { CheckoutDescription } from "./describeCheckout.ts";
import { testCasesPath } from "./testCases.ts";

/** What was generated, so that measuring can't assume anything else. */
export interface Manifest {
	checkouts: GeneratedCheckout[];
	files: number[];
	rules: string[];

	/** The linters and type checkers installed for each workspace. */
	versions: Record<string, string[]>;
}

interface GeneratedCheckout extends CheckoutDescription {
	/** The path of each packed artifact, by package name. */
	artifacts: Record<string, string>;

	path: string;

	/** Slugs of the native scenarios that the checkout has packages for. */
	scenarios: string[];
}

const manifestSchema: z.ZodType<Manifest> = z.object({
	checkouts: z.array(
		z.object({
			artifacts: z.record(z.string(), z.string()),
			branch: z.string(),
			commit: z.string(),
			name: z.string(),
			packed: z.number(),
			path: z.string(),
			scenarios: z.array(z.string()),
			stale: z.array(z.string()),
			uncommittedChanges: z.boolean(),
		}),
	),
	files: z.array(z.number()),
	rules: z.array(z.string()),
	versions: z.record(z.string(), z.array(z.string())),
});

const manifestPath = path.join(testCasesPath, "manifest.json");

export async function readManifest(): Promise<Manifest> {
	try {
		return jsonCodec(manifestSchema).decode(
			(await fs.readFile(manifestPath)).toString(),
		);
	} catch (error) {
		throw new Error("Run the generate script before measuring.", {
			cause: error,
		});
	}
}

export async function writeManifest(manifest: Manifest): Promise<void> {
	await fs.writeFile(
		manifestPath,
		`${JSON.stringify(manifest, undefined, "\t")}\n`,
	);
}

/**
 * Lists the installed versions that decide what a workspace measures.
 */
export async function readVersions(workspacePath: string): Promise<string[]> {
	const installed = await fs.readdir(
		path.join(workspacePath, "node_modules/.pnpm"),
	);

	return [
		...new Set(
			installed.flatMap(
				(directory) =>
					/^(?:@typescript\+typescript6|eslint|oxlint|oxlint-tsgolint|tsrs|typescript|typescript-eslint)@[^_(]+/.exec(
						directory,
					)?.[0] ?? [],
			),
		),
	]
		.map((version) => version.replace("+", "/"))
		.toSorted();
}
