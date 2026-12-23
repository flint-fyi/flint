import type { ConsumerFiles } from "./createConsumerFiles.ts";
import { describeInstalled, packageDirectory } from "./describeInstalled.ts";

/**
 * Oxlint gets a consumer of its own so that its versions are listed apart.
 */
export async function createOxlintConsumerFiles(): Promise<ConsumerFiles> {
	const [oxlint, tsgolint] = await Promise.all([
		describeInstalled(packageDirectory, "oxlint"),
		describeInstalled(packageDirectory, "oxlint-tsgolint"),
	]);

	return {
		packageFile: {
			dependencies: { oxlint, "oxlint-tsgolint": tsgolint },
			name: "@flint.fyi/performance-testing-cases-oxlint",
			private: true,
			type: "module",
		},
		workspaceFile: {},
	};
}
