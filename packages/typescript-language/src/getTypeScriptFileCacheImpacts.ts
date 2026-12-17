import type { LanguageFileCacheImpacts, LinterHost } from "@flint.fyi/core";

import { collectReferencedFilePaths } from "./collectReferencedFilePaths.ts";
import { createTypeScriptServerHost } from "./createTypeScriptServerHost.ts";
import type { TypeScriptFileServices } from "./types/services.ts";
import { containsGlobalDeclarations } from "./utils/containsGlobalDeclarations.ts";

export function getTypeScriptFileCacheImpacts(
	services: TypeScriptFileServices,
	host: LinterHost,
): LanguageFileCacheImpacts {
	return {
		dependencies: [
			// TODO: Add support for multi-TSConfig workspaces.
			// https://github.com/flint-fyi/flint/issues/64 & more.
			"tsconfig.json",

			...collectReferencedFilePaths(
				services.program,
				services.sourceFile,
				createTypeScriptServerHost(host),
			),
		],
		isGlobalDependency: containsGlobalDeclarations(services.sourceFile),
	};
}
