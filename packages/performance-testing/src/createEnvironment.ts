import type { Variant } from "./variants.ts";

// Anything else that a shell happens to set, such as NODE_OPTIONS or DEBUG,
// could change what is measured.
const keptNames = new Set([
	"APPDATA",
	"COMSPEC",
	"HOME",
	"LOCALAPPDATA",
	"PATH",
	"PATHEXT",
	"SYSTEMROOT",
	"TEMP",
	"TMP",
	"TMPDIR",
	"USERPROFILE",
]);

export function createEnvironment(
	{ environment }: Pick<Variant, "environment">,
	inherited: NodeJS.ProcessEnv,
): NodeJS.ProcessEnv {
	return {
		...Object.fromEntries(
			Object.entries(inherited).filter(([name]) =>
				keptNames.has(name.toUpperCase()),
			),
		),
		...environment,
	};
}
