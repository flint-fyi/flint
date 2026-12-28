import { nullThrows } from "@flint.fyi/utils";

import type { FinalizedFileResults } from "../running/finalizeFileResults.ts";
import type { LinterHost } from "../types/host.ts";

/**
 * Reads a file, unless it changed since `fileResults` were linted:
 * its text differs from their `sourceText`, or it was touched after their cache `timestamp`.
 * @returns The file's text, or `undefined` if it changed since linting.
 */
export async function readFileIfUnmodified(
	host: LinterHost,
	absoluteFilePath: string,
	fileResults?: Pick<FinalizedFileResults, "sourceText" | "timestamp">,
): Promise<string | undefined> {
	const fileContent = nullThrows(
		await host.readFile(absoluteFilePath),
		"Expected linted file to exist.",
	);

	if (fileResults?.sourceText !== undefined) {
		return fileContent === fileResults.sourceText ? fileContent : undefined;
	}

	if (fileResults?.timestamp === undefined) {
		return fileContent;
	}

	const touchTime = await host.getFileTouchTime(absoluteFilePath);
	return touchTime !== undefined && touchTime <= fileResults.timestamp
		? fileContent
		: undefined;
}
