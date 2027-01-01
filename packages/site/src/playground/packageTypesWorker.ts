import { loadPackageTypes } from "./loadPackageTypes.ts";
import { playgroundDirectory } from "./playgroundDirectory.ts";
import type { PlaygroundFile } from "./types.ts";

globalThis.addEventListener(
	"message",
	({ data, ports }: MessageEvent<PlaygroundFile[]>) => {
		const [port] = ports;

		loadPackageTypes(data, playgroundDirectory).then(
			(packageTypes) => {
				port.postMessage(packageTypes);
			},
			() => {
				port.postMessage(new Map());
			},
		);
	},
);
