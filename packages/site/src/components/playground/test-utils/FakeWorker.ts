import type { PlaygroundRequest } from "~/playground/types.ts";
import { vi } from "vitest";

/**
 * Stands in for the playground's sandboxed worker in tests, which send its messages by hand.
 */
export class FakeWorker extends EventTarget {
	static instances: FakeWorker[] = [];

	static get latest(): FakeWorker {
		const worker = FakeWorker.instances.at(-1);
		if (!worker) {
			throw new Error("No worker has been created.");
		}

		return worker;
	}
	readonly postMessage = vi.fn<(request: PlaygroundRequest) => void>();

	readonly terminate = vi.fn<() => void>();

	get latestRequest(): PlaygroundRequest {
		const request = this.postMessage.mock.lastCall?.[0];
		if (!request) {
			throw new Error("The worker hasn't received a request.");
		}

		return request;
	}

	constructor() {
		super();
		FakeWorker.instances.push(this);
	}

	send(data: unknown): void {
		this.dispatchEvent(
			new MessageEvent("message", { data: JSON.stringify(data) }),
		);
	}
}
