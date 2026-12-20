import { existsSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

import {
	getTsrsBindingPlatformName,
	tsrsBindingPlatforms,
} from "./tsrsBindingPlatforms.ts";

export interface TsrsBinding {
	Session: new (
		cwd: string,
		callbacks: string[],
		caseSensitive: boolean,
		runExternalCode: boolean,
	) => TsrsSession;
}

export interface TsrsSession {
	close(): void;
	request(
		method: string,
		payload: string,
		answerCallback: AnswerCallback,
	): string;
	requestBinary(
		method: string,
		payload: Uint8Array,
		answerCallback: AnswerCallback,
	): Uint8Array;
}

type AnswerCallback = (name: string, payload: string) => string;

const buildCommand = "pnpm --filter=typescript-language build:tsrs";

const require = createRequire(import.meta.url);

let binding: TsrsBinding | undefined;

/**
 * Loads the addon from a build in Flint's repository when there is one,
 * and otherwise from the platform package that installing Flint added.
 */
export function loadTsrsBinding(): TsrsBinding {
	binding ??= loadTsrsBindingUncached();
	return binding;
}

function describeMissingPackage(packageName: string, platform: string): string {
	try {
		require.resolve(`${packageName}/package.json`);
	} catch {
		return [
			`Could not find ${packageName}, which has Flint's native tsrs binding for ${platform}.`,
			"Installing @flint.fyi/typescript-language adds it as an optional dependency, which package managers skip when they're told to omit optional dependencies, or when the lockfile or node_modules came from another platform.",
			"Reinstall your dependencies on this platform to add it.",
		].join("\n");
	}

	return `${packageName} has no built tsrs binding. In Flint's repository, build it: ${buildCommand}`;
}

function loadTsrsBindingUncached(): TsrsBinding {
	// Published packages never include this file: only building the addon in
	// Flint's repository writes it.
	const localBuild = path.join(import.meta.dirname, "../tsrs.node");
	if (existsSync(localBuild)) {
		return requireBinding(
			localBuild,
			`Could not load Flint's tsrs binding from ${localBuild}. Rebuild it from Flint's repository: ${buildCommand}`,
		);
	}

	const platform = getTsrsBindingPlatformName();
	if (!Object.hasOwn(tsrsBindingPlatforms, platform)) {
		throw new Error(
			[
				`Flint's TypeScript language has no native tsrs binding for ${platform}.`,
				`It is published for: ${Object.keys(tsrsBindingPlatforms).join(", ")}.`,
			].join("\n"),
		);
	}

	const packageName = `@flint.fyi/tsrs-binding-${platform}`;
	let packagePath: string;
	try {
		packagePath = require.resolve(packageName);
	} catch (error) {
		throw new Error(describeMissingPackage(packageName, platform), {
			cause: error,
		});
	}

	return requireBinding(
		packagePath,
		`Could not load Flint's native tsrs binding from ${packageName} at ${packagePath}.`,
	);
}

function requireBinding(bindingPath: string, message: string): TsrsBinding {
	try {
		return require(bindingPath) as TsrsBinding;
	} catch (error) {
		throw new Error(message, { cause: error });
	}
}
