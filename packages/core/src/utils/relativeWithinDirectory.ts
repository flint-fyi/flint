import { pathKey } from "@flint.fyi/utils";

export function relativeWithinDirectory(
	normalizedPath: string,
	normalizedDirectory: string,
	caseSensitiveFs: boolean,
): string | undefined {
	const fileKey = pathKey(normalizedPath, caseSensitiveFs);
	const directoryKey = pathKey(normalizedDirectory, caseSensitiveFs);
	if (fileKey === directoryKey) {
		return "";
	}

	const prefix = directoryKey.endsWith("/") ? directoryKey : `${directoryKey}/`;
	if (!fileKey.startsWith(prefix)) {
		return undefined;
	}

	if (fileKey.length === normalizedPath.length) {
		return normalizedPath.slice(prefix.length);
	}

	// Lowercasing can expand a character, so count path segments instead.
	const depth = prefix.split("/").length - 1;
	return normalizedPath.split("/").slice(depth).join("/");
}
