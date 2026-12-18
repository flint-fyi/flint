/**
 * The base64 SHA-256 hash of text's UTF-8 bytes, matching `LinterHost.hashFiles` for files holding that text.
 */
export async function hashText(text: string): Promise<string> {
	const digest = await crypto.subtle.digest(
		"SHA-256",
		new TextEncoder().encode(text),
	);
	return new Uint8Array(digest).toBase64();
}
