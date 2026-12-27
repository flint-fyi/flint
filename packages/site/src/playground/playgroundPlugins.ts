import type { AnyRule } from "@flint.fyi/core";

import type { PlaygroundPluginId } from "./types.ts";

/**
 * The parts of a plugin the playground reads, without each plugin's own rule types.
 */
export interface PlaygroundPluginSource {
	name: string;
	presets: Record<string, AnyRule[]>;
	rulesById: Map<string, AnyRule>;
}

/**
 * Loads each plugin when a file first needs it, so the playground doesn't download them all up front.
 */
export const playgroundPluginLoaders: Record<
	PlaygroundPluginId,
	() => Promise<PlaygroundPluginSource>
> = {
	browser: async () => (await import("@flint.fyi/browser")).browser,
	css: async () => (await import("@flint.fyi/css")).css,
	json: async () => (await import("@flint.fyi/json")).json,
	jsx: async () => (await import("@flint.fyi/jsx")).jsx,
	node: async () => (await import("@flint.fyi/node")).node,
	"package-json": async () =>
		(await import("@flint.fyi/package-json")).packageJson,
	ts: async () => (await import("@flint.fyi/ts")).ts,
	yaml: async () => (await import("@flint.fyi/yaml")).yaml,
};
