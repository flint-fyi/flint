import fs from "node:fs/promises";
import path from "node:path";

import { execa } from "execa";

import type { FlintCheckout } from "./options.ts";

export interface CheckoutDescription {
	branch: string;
	commit: string;

	/** Whether the checkout moved to another commit after it was packed. */
	movedSincePacking: boolean;

	name: string;
	uncommittedChanges: boolean;
}

/**
 * Describes the code that a checkout's packed artifacts should be built from.
 */
export async function describeCheckout(
	checkout: FlintCheckout,
	artifacts: Iterable<string>,
): Promise<CheckoutDescription> {
	const git = execa({ cwd: checkout.path });
	const [branch, commit, log, status] = await Promise.all([
		git("git", ["branch", "--show-current"]),
		git("git", ["rev-parse", "HEAD"]),
		git("git", ["rev-parse", "--git-path", "logs/HEAD"]),
		git("git", ["status", "--porcelain", "--untracked-files=no"]),
	]);
	const moved = (await fs.stat(path.resolve(checkout.path, log.stdout)))
		.mtimeMs;
	const packed = await Promise.all(
		Array.from(
			artifacts,
			async (artifact) => (await fs.stat(artifact)).mtimeMs,
		),
	);

	return {
		branch: branch.stdout,
		commit: commit.stdout,
		movedSincePacking: packed.some((time) => time < moved),
		name: checkout.name,
		uncommittedChanges: status.stdout !== "",
	};
}
