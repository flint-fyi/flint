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
	const packagePaths = Array.from(artifacts.keys(), getPackagePath);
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
						path.join(checkout.path, getPackagePath(packageName)),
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

function getPackagePath(packageName: string): string {
	const platformPrefix = "@flint.fyi/tsrs-binding-";

	return packageName.startsWith(platformPrefix)
		? path.join(
				"packages/typescript-language/npm",
				packageName.slice(platformPrefix.length),
			)
		: path.join("packages", path.basename(packageName));
}

/**
 * A platform package only has the native addon that building it copies in.
 * Packages for other platforms have no addon here, and pack empty.
 */
async function isPlatformPackageStale(
	packagePath: string,
	packed: number,
): Promise<boolean> {
	const built = await getModifiedTime(
		path.join(packagePath, "tsrs.node"),
	).catch(() => undefined);
	if (built === undefined) {
		return await isMissingHostAddon(packagePath);
	}
	if (built > packed) {
		return true;
	}

	const crate = path.join(packagePath, "../../tsrs-binding");
	const sources = await Array.fromAsync(
		fs.glob("**/*.{lock,rs,toml}", { cwd: crate }),
	);
	const changed = await Promise.all(
		sources.map(async (source) => getModifiedTime(path.join(crate, source))),
	);

	return changed.some((time) => time > built);
}

/** Linux has a glibc and a musl package, and building copies into one of them. */
async function isMissingHostAddon(packagePath: string): Promise<boolean> {
	const host = `${process.platform}-${process.arch}`;
	const platform = path.basename(packagePath);
	if (platform !== host && !platform.startsWith(`${host}-`)) {
		return false;
	}

	const built = await Array.fromAsync(
		fs.glob(`${host}*/tsrs.node`, { cwd: path.dirname(packagePath) }),
	);

	return !built.length;
}

async function isStale(
	packagePath: string,
	artifact: string,
): Promise<boolean> {
	const packed = await getModifiedTime(artifact);
	if (path.basename(path.dirname(packagePath)) === "npm") {
		return await isPlatformPackageStale(packagePath, packed);
	}

	const sources = await fs.readdir(path.join(packagePath, "src"), {
		recursive: true,
		withFileTypes: true,
	});
	const [built, ...changed] = await Promise.all([
		getModifiedTime(path.join(packagePath, "dist/index.mjs")),
		getModifiedTime(path.join(packagePath, "package.json")),
		...sources
			.filter((entry) => entry.isFile() && !/\.test\.\w+$/.test(entry.name))
			.map(async (entry) =>
				getModifiedTime(path.join(entry.parentPath, entry.name)),
			),
	]);

	return changed.some((time) => time > Math.min(built, packed));
}
