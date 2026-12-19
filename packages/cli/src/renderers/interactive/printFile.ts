import { relative } from "pathe";

import type { FileResults, LinterHost } from "@flint.fyi/core";
import { nullThrows } from "@flint.fyi/utils";

import type { Presenter } from "../../presenters/types.ts";

export async function printFile(
	host: LinterHost,
	filePath: string,
	presenter: Presenter,
	{ languageReports, reports }: FileResults,
): Promise<string> {
	return (
		await Array.fromAsync(
			presenter.renderFile({
				file: {
					filePath: relative(
						host.getRepositoryRoot() ?? host.getCurrentDirectory(),
						filePath,
					),
					text: nullThrows(
						host.readFileSync(filePath),
						"Expected reported file to exist.",
					),
				},
				languageReports,
				reports,
			}),
		)
	)
		.join("")
		.trim();
}
