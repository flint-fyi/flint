const cachedTexts = new Map<string, Promise<string | undefined>>();

/**
 * Fetches a URL's text once, treating missing files and failures as `undefined`.
 * Failures other than missing files aren't cached, so a later lint retries them.
 */
export function fetchPackageText(
	url: string,
	signal: AbortSignal,
): Promise<string | undefined> {
	const cached = cachedTexts.get(url);
	if (cached) {
		return cached;
	}

	const text = fetchText(url, signal).catch(() => {
		cachedTexts.delete(url);
		return undefined;
	});
	cachedTexts.set(url, text);

	return text;
}

async function fetchText(
	url: string,
	signal: AbortSignal,
): Promise<string | undefined> {
	const response = await fetch(url, { signal });
	if (response.status === 404) {
		return undefined;
	}

	if (!response.ok) {
		throw new Error(`Fetching ${url} failed: ${response.status}`);
	}

	return await response.text();
}
