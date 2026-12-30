import type { LinterHost } from "../types/host.ts";
import type { RelayFileSystemWatcher } from "./createRelayFileSystemWatcher.ts";
import { withFileSystemWatcher } from "./withFileSystemWatcher.ts";

/**
 * Uses a relay watcher for the host's watchers and notifies it of the host's own writes,
 * so watchers such as TypeScript's see a write before the next lint reads it.
 */
export function withRelayFileSystemWatcher(
	host: LinterHost,
	watcher: RelayFileSystemWatcher,
): LinterHost {
	return {
		...withFileSystemWatcher(host, watcher),
		async writeFile(filePathAbsolute, content) {
			await host.writeFile(filePathAbsolute, content);
			watcher.notifyChange(filePathAbsolute);
		},
		writeFileSync(filePathAbsolute, content) {
			host.writeFileSync(filePathAbsolute, content);
			watcher.notifyChange(filePathAbsolute);
		},
	};
}
