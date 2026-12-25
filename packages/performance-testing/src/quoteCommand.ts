export type Command = readonly [string, ...string[]];

/**
 * Joins a command into the string form that shells and Hyperfine split again.
 */
export function quoteCommand(command: Command): string {
	return command.map((part) => JSON.stringify(part)).join(" ");
}
