import fs from "node:fs/promises";
import path from "node:path";
import { isDeepStrictEqual } from "node:util";

import { execa } from "execa";

import type { FlintCheckout } from "./options.ts";

export interface CheckoutDescription {
	branch: string;
	commit: string;
	name: string;

	/** When the last artifact was packed, in milliseconds since the epoch. */
	packed: number;

	/** What changed after it was last built or packed. */
	stale: string[];

	uncommittedChanges: boolean;
}

/** Packing replaces each catalog: version with the one in this file. */
const workspaceFile = "pnpm-workspace.yaml";

/**
 * Describes the code in a checkout, and whether its packed artifacts match it.
 */
export async function describeCheckout(
	checkout: FlintCheckout,
	artifacts: ReadonlyMap<string, string>,
): Promise<CheckoutDescription> {
	const git = execa({ cwd: checkout.path });
	const packagePaths = Array.from(artifacts.keys(), (packageName) =>
		path.join("packages", path.basename(packageName)),
	);
	const [branch, commit, status, packed, workspaceModified, stalePackages] =
		await Promise.all([
			git("git", ["branch", "--show-current"]),
			git("git", ["rev-parse", "HEAD"]),
			git("git", [
				"status",
				"--porcelain",
				"--",
				...packagePaths,
				workspaceFile,
			]),
			Promise.all(Array.from(artifacts.values(), getModifiedTime)),
			getModifiedTime(path.join(checkout.path, workspaceFile)),
			Promise.all(
				Array.from(artifacts, async ([packageName, artifact]) =>
					(await isStale(
						path.join(checkout.path, "packages", path.basename(packageName)),
						artifact,
					))
						? [packageName]
						: [],
				),
			),
		]);

	return {
		branch: branch.stdout,
		commit: commit.stdout,
		name: checkout.name,
		packed: Math.max(...packed),
		stale: [
			...stalePackages.flat(),
			...(workspaceModified > Math.min(...packed) ? [workspaceFile] : []),
		],
		uncommittedChanges: status.stdout !== "",
	};
}

/**
 * Warns when what was installed for a checkout isn't its current code.
 */
export async function findStaleness(
	generated: CheckoutDescription & {
		artifacts: Record<string, string>;
		path: string;
	},
): Promise<string[]> {
	const { name, packed, stale } = await describeCheckout(
		generated,
		new Map(Object.entries(generated.artifacts)),
	);

	return [
		...(generated.stale.length
			? [
					`${name} was built or packed before the latest changes to ${generated.stale.join(", ")}, so its packages may not match the commit listed below.`,
				]
			: []),
		...(packed === generated.packed && isDeepStrictEqual(stale, generated.stale)
			? []
			: [
					`${name} changed after its cases were generated, and those changes weren't measured.`,
				]),
	];
}

async function getModifiedTime(filePath: string): Promise<number> {
	return (await fs.stat(filePath)).mtimeMs;
}

/** Packing a package leaves its native addon out without a word if it wasn't built. */
async function isAddonStale(
	packagePath: string,
	packed: number,
): Promise<boolean> {
	const sources = await Array.fromAsync(
		fs.glob("tsrs-binding/**/*.{lock,rs,toml}", { cwd: packagePath }),
	);
	if (!sources.length) {
		return false;
	}
	const [built, ...changed] = await Promise.all([
		getModifiedTime(path.join(packagePath, "tsrs.node")).catch(() => 0),
		...sources.map(async (source) =>
			getModifiedTime(path.join(packagePath, source)),
		),
	]);

	return built > packed || changed.some((time) => time > built);
}

async function isStale(
	packagePath: string,
	artifact: string,
): Promise<boolean> {
	const sources = await fs.readdir(path.join(packagePath, "src"), {
		recursive: true,
		withFileTypes: true,
	});
	const [built, packed, ...changed] = await Promise.all([
		getModifiedTime(path.join(packagePath, "dist/index.mjs")),
		getModifiedTime(artifact),
		getModifiedTime(path.join(packagePath, "package.json")),
		...sources
			.filter((entry) => entry.isFile() && !/\.test\.\w+$/.test(entry.name))
			.map(async (entry) =>
				getModifiedTime(path.join(entry.parentPath, entry.name)),
			),
	]);

	return (
		changed.some((time) => time > Math.min(built, packed)) ||
		(await isAddonStale(packagePath, packed))
	);
}
