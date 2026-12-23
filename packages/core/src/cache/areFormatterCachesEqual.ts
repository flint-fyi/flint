import type { FormatterCacheStorage } from "../types/cache.ts";

export function areFormatterCachesEqual(
	first: FormatterCacheStorage | undefined,
	second: FormatterCacheStorage | undefined,
): boolean {
	if (!first || !second) {
		return first === second;
	}

	const firstConfigs = Object.entries(first.configs);

	return (
		first.name === second.name &&
		firstConfigs.length === Object.keys(second.configs).length &&
		firstConfigs.every(
			([filePath, timestamp]) =>
				Object.hasOwn(second.configs, filePath) &&
				second.configs[filePath] === timestamp,
		)
	);
}
