/**
 * Writes a change's camelCase id as words, such as "Remove debugger" for `removeDebugger`.
 */
export function getPlaygroundChangeLabel(id: string): string {
	const words = id.replaceAll(/(?<=[a-z\d])(?=[A-Z])/g, " ").toLowerCase();

	return `${words.charAt(0).toUpperCase()}${words.slice(1)}`;
}
