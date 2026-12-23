import type { SyncTransport } from "typescript-native/sync/transport";

export interface TypeScriptTransportContext {
	currentDirectory: string;
	useCaseSensitiveFileNames: boolean;
}

/**
 * Creates the transport that a project session sends TypeScript requests over,
 * in place of a TypeScript process, such as one to TypeScript's WebAssembly
 * build where processes can't be started.
 */
export type TypeScriptTransportFactory = (
	context: TypeScriptTransportContext,
) => SyncTransport;

let registeredFactory: TypeScriptTransportFactory | undefined;

export function getTypeScriptTransportFactory():
	TypeScriptTransportFactory | undefined {
	return registeredFactory;
}

/**
 * Makes project sessions started after this call use transports from
 * `factory`, rather than starting TypeScript processes.
 * @returns A function that unregisters `factory`, if it is still registered.
 */
export function registerTypeScriptTransport(
	factory: TypeScriptTransportFactory,
): () => void {
	registeredFactory = factory;
	return () => {
		if (registeredFactory === factory) {
			registeredFactory = undefined;
		}
	};
}
