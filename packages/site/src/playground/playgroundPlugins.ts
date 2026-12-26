import type { AnyRule } from "@flint.fyi/core";
import { json } from "@flint.fyi/json";
import { jsx } from "@flint.fyi/jsx";
import { ts } from "@flint.fyi/ts";

import type { PlaygroundPluginId } from "./types.ts";

/**
 * The parts of a plugin the playground reads, without each plugin's own rule types.
 */
export interface PlaygroundPluginSource {
	name: string;
	presets: Record<string, AnyRule[]>;
	rulesById: Map<string, AnyRule>;
}

export const playgroundPlugins: Record<
	PlaygroundPluginId,
	PlaygroundPluginSource
> = { json, jsx, ts };
