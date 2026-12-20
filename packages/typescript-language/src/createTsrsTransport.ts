import { serverFS, type FileSystemCallbacks } from "tsrs/fs";
import type { SyncTransport } from "tsrs/sync/transport";

import { loadTsrsBinding, type TsrsSession } from "./loadTsrsBinding.ts";

export interface TsrsTransportOptions {
	cwd: string;

	/** Whether configs may run the programs they name, such as content mappers. */
	runExternalCode?: boolean;
}

type Callback = (...parameters: unknown[]) => unknown;

const sentinelNames = new Map<unknown, string>(
	Object.entries(serverFS).map(([name, sentinel]) => [sentinel, name]),
);

/** Creates a transport to a tsrs API session that runs in this process. */
export function createTsrsTransport({
	cwd,
	runExternalCode = false,
}: TsrsTransportOptions): SyncTransport {
	const callbacks = new Map<string, Callback>();
	const callbackArguments: string[] = [];
	let session: TsrsSession | undefined;

	const getSession = (): TsrsSession => {
		session ??= new (loadTsrsBinding().Session)(
			cwd,
			callbackArguments,
			runExternalCode,
		);
		return session;
	};

	const answerCallback = (name: string, payload: string): string => {
		const parameter = JSON.parse(payload) as
			string | { data: string; path: string };
		const result = callbacks.get(name)?.(
			...(typeof parameter === "string"
				? [parameter]
				: [parameter.path, parameter.data]),
		);
		const kind =
			sentinelNames.get(result) ??
			(result === undefined && (name === "readFile" || name === "stat")
				? "missing"
				: "value");
		return JSON.stringify({ kind, ...(kind === "value" && { value: result }) });
	};

	return {
		close: () => {
			session?.close();
		},
		// These are for collecting timing, which Flint doesn't do.
		lastBytesReceived: 0,
		lastBytesSent: 0,
		requestBinarySync: (method, payload) =>
			getSession().requestBinary(method, payload, answerCallback),
		requestSync: (method, payload) =>
			getSession().request(method, payload, answerCallback),
		// The client calls this once, before its first request.
		setFileSystem: (fs: FileSystemCallbacks) => {
			for (const [name, callback] of Object.entries(fs)) {
				if (typeof callback === "function") {
					callbacks.set(name, callback as Callback);
					callbackArguments.push(name);
				} else if (callback !== serverFS.useOS) {
					callbackArguments.push(
						`${name}:${String(sentinelNames.get(callback))}`,
					);
				}
			}
		},
	};
}
