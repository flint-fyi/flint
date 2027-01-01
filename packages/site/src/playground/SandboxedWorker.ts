import playgroundWorkerUrl from "./playgroundWorker.ts?worker&url";

/**
 * Runs the playground's worker in a sandboxed iframe, so code it runs can't access the site or network.
 * Its messages must be treated as untrusted.
 */
export class SandboxedWorker extends EventTarget {
	readonly #frame = document.createElement("iframe");
	#isLoaded = false;

	constructor() {
		super();

		this.#frame.hidden = true;
		// Astro's dev server blocks requests from sandboxed origins.
		this.#frame.sandbox.value = import.meta.env.DEV
			? "allow-scripts allow-same-origin"
			: "allow-scripts";
		this.#frame.srcdoc = createSandboxDocument(
			new URL(playgroundWorkerUrl, location.href),
		);
		this.#frame.addEventListener("load", () => {
			this.#isLoaded = true;
		});

		addEventListener("message", this.#handleMessage);
		document.body.append(this.#frame);
	}

	postMessage(message: unknown): void {
		const send = (): void => {
			// Sandboxed origins can't be named as a target.
			this.#frame.contentWindow?.postMessage(message, "*");
		};

		if (this.#isLoaded) {
			send();
		} else {
			this.#frame.addEventListener("load", send, { once: true });
		}
	}

	terminate(): void {
		removeEventListener("message", this.#handleMessage);
		this.#frame.remove();
	}

	readonly #handleMessage = (event: MessageEvent<unknown>): void => {
		// Sandboxed origins are all "null", so only the source identifies the iframe.
		if (event.source !== this.#frame.contentWindow) {
			return;
		}

		this.dispatchEvent(
			event.data === "error"
				? new Event("error")
				: new MessageEvent("message", { data: event.data }),
		);
	};
}

function createSandboxDocument({ href, origin }: URL): string {
	const nonce = crypto.randomUUID();
	const policy = [
		"default-src 'none'",
		"base-uri 'none'",
		"form-action 'none'",
		// WebKit doesn't match 'self' in sandboxed workers, so the origin is named.
		`script-src 'nonce-${nonce}' ${origin}`,
		// Firefox checks the worker's own imports against worker-src.
		`worker-src blob: ${origin}`,
	].join("; ");

	// Sandboxed pages can't start workers from URLs, and Chromium also refuses
	// module workers from blobs, so a classic worker imports the real one.
	const workerCode = `import(${JSON.stringify(href)}).then(
	() => postMessage("loaded"),
	() => postMessage("error"),
);`;

	return `<!doctype html>
<meta http-equiv="Content-Security-Policy" content="${policy}">
<script nonce="${nonce}">
	const worker = new Worker(
		URL.createObjectURL(new Blob([${JSON.stringify(workerCode)}])),
	);
	const loaded = new Promise((resolve) => {
		worker.addEventListener("message", ({ data }) => {
			if (data === "loaded") {
				resolve();
			} else {
				parent.postMessage(data, "*");
			}
		});
	});

	worker.addEventListener("error", () => {
		parent.postMessage("error", "*");
	});
	addEventListener("message", ({ data, source }) => {
		if (source === parent) {
			loaded.then(() => {
				worker.postMessage(data);
			});
		}
	});
</script>`;
}
