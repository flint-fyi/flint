import type { LanguageFile } from "@flint.fyi/core";

import type { TypeScriptFileServices } from "../types/services.ts";

/**
 * Reads the services that core only exposes to a language's own rules.
 */
export function getFileServices(file: LanguageFile): TypeScriptFileServices {
	return (file as LanguageFile & { services: TypeScriptFileServices }).services;
}
