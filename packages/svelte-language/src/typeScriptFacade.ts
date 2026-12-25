import path from "node:path";
import url from "node:url";

import { createTsgoFacade, type TsgoFacade } from "svelte2tsx/tsgo";

// svelte2tsx would otherwise parse with whichever `typescript` it resolves,
// which in a user's project can be TypeScript 6. tsrs has TypeScript 7's API.
const typeScriptDirectory = path.dirname(
	url.fileURLToPath(import.meta.resolve("tsrs/package.json")),
);

let facade: Promise<TsgoFacade> | undefined;

/**
 * Closes the TypeScript process svelte2tsx parses scripts with, so it does not
 * keep the content mapper alive after its input ends.
 */
export async function disposeTypeScriptFacade(): Promise<void> {
	const current = facade;
	facade = undefined;
	(await current)?.dispose();
}

export async function getTypeScriptFacade(): Promise<TsgoFacade> {
	facade ??= createTsgoFacade({ typescript: typeScriptDirectory });
	return await facade;
}
