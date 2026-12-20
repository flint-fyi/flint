import path from "node:path";

import type {
	FileAboutData,
	LanguageFileCacheImpacts,
	LinterHost,
} from "@flint.fyi/core";

import { collectReferencedFilePaths } from "./collectReferencedFilePaths.ts";
import { getTypeScriptContentMapperRegistrations } from "./contentMappers.ts";
import { findNearestConfigFile } from "./findNearestConfigFile.ts";
import { isInferredProject } from "./isInferredProject.ts";
import type { TypeScriptFileServices } from "./types/services.ts";
import { containsGlobalDeclarations } from "./utils/containsGlobalDeclarations.ts";

export function getTypeScriptFileCacheImpacts(
	about: FileAboutData,
	services: TypeScriptFileServices,
	host: LinterHost,
): LanguageFileCacheImpacts {
	const mapperConfigFilePath = findMapperConfigFile(about, services, host);

	return {
		dependencies: [
			// TODO: Add support for multi-TSConfig workspaces.
			// https://github.com/flint-fyi/flint/issues/64 & more.
			"tsconfig.json",

			...(mapperConfigFilePath ? [mapperConfigFilePath] : []),

			...collectReferencedFilePaths(
				services.program,
				services.typeChecker,
				services.sourceFile,
			),
		],
		isGlobalDependency: containsGlobalDeclarations(services.sourceFile),
	};
}

// A content mapper may read its own config, such as `svelte.config.js`, which
// changes the file's mapped text without the file itself changing. Mappers look
// for it from their project's config, so this does too. A config created after
// the file was cached is not noticed until the file itself changes.
function findMapperConfigFile(
	{ filePathAbsolute }: FileAboutData,
	{ project }: TypeScriptFileServices,
	host: LinterHost,
): string | undefined {
	const configFileNames = getTypeScriptContentMapperRegistrations().find(
		(registration) =>
			registration.extensions.includes(path.extname(filePathAbsolute)),
	)?.configFileNames;

	return (
		configFileNames &&
		findNearestConfigFile(
			host,
			(!isInferredProject(project) && project.configFileName) ||
				filePathAbsolute,
			new Map(),
			configFileNames,
		)
	);
}
