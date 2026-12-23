import { wasmURL } from "@typescript/typescript-wasip1-wasm";
import {
	serverFS as tsrsServerFS,
	type FileSystemCallbacks as TsrsFileSystemCallbacks,
} from "tsrs/fs";
import { serverFS, type FileSystemCallbacks } from "typescript-native/fs";
import { instantiateWasmSync, WasmTransport } from "typescript-native/wasm";

import { registerTypeScriptTransport } from "@flint.fyi/typescript-language";

let registration: Promise<void> | undefined;

/**
 * Starts TypeScript's WebAssembly build for type-aware linting,
 * and creates the tsconfig.json that linting uses.
 */
export async function loadTypeScriptFiles(
	directory: string,
): Promise<Map<string, string>> {
	registration ??= registerTypeScriptWasm().catch((error: unknown) => {
		// Lets a later lint retry, such as after a network error.
		registration = undefined;
		throw error;
	});

	await registration;

	return new Map([
		[
			// Lets JSX type check without a framework's types, such as React's.
			`${directory}/jsx.d.ts`,
			"declare namespace JSX { interface Element {} interface IntrinsicElements { [name: string]: unknown } }",
		],
		[
			`${directory}/tsconfig.json`,
			JSON.stringify({
				compilerOptions: {
					allowJs: true,
					jsx: "preserve",
					module: "preserve",
					moduleResolution: "bundler",
					noEmit: true,
					strict: true,
					target: "esnext",
				},
			}),
		],
	]);
}

async function registerTypeScriptWasm(): Promise<void> {
	const module = await WebAssembly.compileStreaming(fetch(wasmURL));
	// Lint passes start sessions one at a time, so they can share an instance.
	const instance = instantiateWasmSync(module);

	registerTypeScriptTransport(
		({ currentDirectory, useCaseSensitiveFileNames }) =>
			new TsrsWasmTransport({
				cwd: currentDirectory,
				instance,
				useCaseSensitiveFileNames,
			}),
	);
}

// tsrs has no WebAssembly build, so tsrs's API client talks to TypeScript's.
// The two packages' copies of this code are the same, but each has its own
// serverFS sentinels, so the file system tsrs's client gives is translated.
const sentinels = new Map<symbol, symbol>(
	Object.entries(tsrsServerFS).map(([name, sentinel]) => [
		sentinel,
		serverFS[name as keyof typeof serverFS],
	]),
);

class TsrsWasmTransport extends WasmTransport {
	override setFileSystem(
		fileSystem: FileSystemCallbacks | TsrsFileSystemCallbacks | undefined,
	): void {
		super.setFileSystem(fileSystem && translateFileSystem(fileSystem));
	}
}

function translateFileSystem(
	fileSystem: FileSystemCallbacks | TsrsFileSystemCallbacks,
): FileSystemCallbacks {
	const translated: Partial<Record<keyof FileSystemCallbacks, unknown>> = {};

	for (const [name, callback] of Object.entries(fileSystem) as [
		keyof FileSystemCallbacks,
		unknown,
	][]) {
		translated[name] =
			typeof callback === "function"
				? (...parameters: unknown[]) =>
						translateSentinel(
							(callback as (...parameters: unknown[]) => unknown)(
								...parameters,
							),
						)
				: translateSentinel(callback);
	}

	return translated as FileSystemCallbacks;
}

function translateSentinel(value: unknown): unknown {
	return typeof value === "symbol" ? (sentinels.get(value) ?? value) : value;
}
