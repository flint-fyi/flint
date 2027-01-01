import type { SnapshotSerializer } from "vitest";

/**
 * Prints a snapshot that is a string without quotes, so its first line stays aligned with the rest.
 */
const rawStringSerializer: SnapshotSerializer = {
	serialize: (value: string, _config, _indentation, depth) =>
		depth ? `"${value}"` : value,
	test: (value) => typeof value === "string",
};

export default rawStringSerializer;
