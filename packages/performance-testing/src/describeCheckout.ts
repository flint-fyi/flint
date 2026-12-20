import fs from "node:fs/promises";
import path from "node:path";

import { execa } from "execa";

import type { FlintCheckout } from "./options.ts";

export interface CheckoutDescription {
	branch: string;
	commit: string;
	name: string;

	/** Packages whose source changed after they were last built or packed. */
	stalePackages: string[];

	uncommittedChanges: boolean;
}

/**
 * Describes the code in a checkout, and whether its packed artifacts match it.
 */
export async function describeCheckout(
	checkout: FlintCheckout,
	artifacts: ReadonlyMap<string, string>,
): Promise<CheckoutDescription> {
	const git = execa({ cwd: checkout.path });
	const [branch, commit, status, stale] = await Promise.all([
		git("git", ["branch", "--show-current"]),
		git("git", ["rev-parse", "HEAD"]),
		git("git", ["status", "--porcelain", "--", "packages"]),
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
		stalePackages: stale.flat(),
		uncommittedChanges: status.stdout !== "",
	};
}

async function getModifiedTime(filePath: string): Promise<number> {
	return (await fs.stat(filePath)).mtimeMs;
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
		getModifiedTime(path.join(packagePath, "dist")),
		getModifiedTime(artifact),
		getModifiedTime(path.join(packagePath, "package.json")),
		...sources
			.filter((entry) => entry.isFile() && !/\.test\.\w+$/.test(entry.name))
			.map(async (entry) =>
				getModifiedTime(path.join(entry.parentPath, entry.name)),
			),
	]);

	return changed.some((time) => time > Math.min(built, packed));
}
