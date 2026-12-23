import { wasmURL } from "@typescript/typescript-wasip1-wasm";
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
			new WasmTransport({
				cwd: currentDirectory,
				instance,
				useCaseSensitiveFileNames,
			}),
	);
}
