import { parsePlaygroundMessage } from "~/playground/parsePlaygroundMessage.ts";
import { requestPackageTypes } from "~/playground/requestPackageTypes.ts";
import { SandboxedWorker } from "~/playground/SandboxedWorker.ts";
import type {
	PlaygroundFile,
	PlaygroundRequest,
	PlaygroundResponse,
} from "~/playground/types.ts";
import { useEffect, useRef, useState } from "react";

const lintDelay = 250;
const lintTimeout = 20_000;

export interface PlaygroundResponseState {
	isPending: boolean;
	response: PlaygroundResponse | undefined;
}

/**
 * Lints files in a sandboxed web worker, ignoring responses for outdated files.
 * The worker is replaced if it fails to load or takes too long to lint.
 * Time spent loading doesn't count towards that limit, since connections can be slow.
 */
export function usePlaygroundResponse(
	files: PlaygroundFile[],
): PlaygroundResponseState {
	const [requestId, setRequestId] = useState(0);
	const [response, setResponse] = useState<PlaygroundResponse>();
	const answeredRequestId = useRef(0);
	const cancelTimeout = useRef<() => void>(undefined);
	const isWorkerLoaded = useRef(false);
	const latestRequestId = useRef(0);
	const sentRequestId = useRef(0);
	const workerRef = useRef<SandboxedWorker>(undefined);

	function fail(error: string): void {
		workerRef.current?.terminate();
		workerRef.current = undefined;
		setResponse({ error, id: latestRequestId.current, kind: "failure" });
	}

	function getWorker(): SandboxedWorker {
		if (workerRef.current) {
			return workerRef.current;
		}

		const worker = new SandboxedWorker();
		isWorkerLoaded.current = false;

		worker.addEventListener("message", (event) => {
			const message = parsePlaygroundMessage((event as MessageEvent).data);

			if (message?.kind === "ready") {
				// Only the first one counts, so the worker can't extend its time.
				if (!isWorkerLoaded.current) {
					isWorkerLoaded.current = true;
					startTimeout();
				}
				return;
			}

			if (!message) {
				cancelTimeout.current?.();
				fail("The playground's linter sent an invalid response.");
				return;
			}

			// Repeated answers would also let the worker extend its time.
			if (
				message.id <= answeredRequestId.current ||
				message.id > sentRequestId.current
			) {
				return;
			}

			answeredRequestId.current = message.id;
			cancelTimeout.current?.();

			if (message.id < sentRequestId.current) {
				startTimeout();
			}

			if (message.id === latestRequestId.current) {
				setResponse(message);
			}
		});

		worker.addEventListener("error", () => {
			cancelTimeout.current?.();
			fail("The playground's linter failed to load. Edit a file to retry.");
		});

		workerRef.current = worker;

		return worker;
	}

	function startTimeout(): void {
		const timeout = setTimeout(() => {
			cancelTimeout.current = undefined;
			fail("Linting took too long, so it was stopped.");
		}, lintTimeout);
		cancelTimeout.current = (): void => {
			clearTimeout(timeout);
			cancelTimeout.current = undefined;
		};
	}

	useEffect(() => {
		getWorker();

		return (): void => {
			cancelTimeout.current?.();
			workerRef.current?.terminate();
			workerRef.current = undefined;
		};
	}, []);

	useEffect(() => {
		const id = (latestRequestId.current += 1);
		setRequestId(id);

		let isCancelled = false;

		function lint(packageTypes?: Map<string, string>): void {
			if (isCancelled) {
				return;
			}

			getWorker().postMessage({
				files,
				id,
				...(packageTypes && { packageTypes }),
			} satisfies PlaygroundRequest);
			sentRequestId.current = id;

			if (isWorkerLoaded.current && !cancelTimeout.current) {
				startTimeout();
			}
		}

		const delay = setTimeout(() => {
			const packageTypes = requestPackageTypes(files);
			if (packageTypes) {
				packageTypes.then(lint, () => {
					lint();
				});
			} else {
				lint();
			}
		}, lintDelay);

		return (): void => {
			isCancelled = true;
			clearTimeout(delay);
		};
	}, [files]);

	return { isPending: response?.id !== requestId, response };
}
