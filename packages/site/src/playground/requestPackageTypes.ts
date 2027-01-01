import { getPlaygroundParser } from "./getPlaygroundParser.ts";
import type { PlaygroundFile } from "./types.ts";

// This can match text that isn't an import, which only loads the worker early.
const packageReferencePattern =
	/\b(?:from|import|require|types)[\s(=]*["'](?!\.)/;

let worker: undefined | Worker;

/**
 * Requests the declaration files that npm imports need, if there might be any.
 * This runs outside of the sandbox, which has no network access.
 * It must only be given the user's files, never anything the sandbox sent,
 * or else code in the sandbox could send out data in package names.
 */
export function requestPackageTypes(
	files: readonly PlaygroundFile[],
): Promise<Map<string, string>> | undefined {
	const typeScriptFiles = files.filter(
		(file) => getPlaygroundParser(file.name) === "typescript",
	);
	if (
		typeScriptFiles.every((file) => !packageReferencePattern.test(file.code))
	) {
		return undefined;
	}

	const currentWorker = (worker ??= new Worker(
		new URL("packageTypesWorker.ts", import.meta.url),
		{ type: "module" },
	));

	return new Promise((resolve) => {
		const { port1, port2 } = new MessageChannel();

		function handleError(): void {
			worker = undefined;
			resolve(new Map());
		}

		port1.addEventListener(
			"message",
			(event: MessageEvent<Map<string, string>>) => {
				currentWorker.removeEventListener("error", handleError);
				port1.close();
				resolve(event.data);
			},
		);
		port1.start();

		currentWorker.addEventListener("error", handleError, { once: true });
		currentWorker.postMessage(typeScriptFiles, [port2]);
	});
}
