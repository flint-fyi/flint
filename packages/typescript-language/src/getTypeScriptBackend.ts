import fs from "node:fs";
import module, { createRequire } from "node:module";
import path from "node:path";
import { env } from "node:process";
import url from "node:url";

import { version as typescriptVersion } from "typescript-native";

const environmentVariable = "FLINT_EXPERIMENTAL_TYPESCRIPT_BACKEND";

/**
 * The executable that answers TypeScript's native API.
 * Only that process is ever swapped: Flint keeps using the API client, AST
 * classes, and enums from `typescript-native`, so a backend must speak exactly
 * the same protocol.
 */
export interface TypeScriptBackend {
	/**
	 * Identifies the backend in Flint's cache, if it's not the default one.
	 */
	cacheKey?: string;

	/**
	 * Path to the executable, if it's not the one `typescript-native` includes.
	 */
	executablePath?: string;
}

interface GetExePathModule {
	default: (modules: {
		fs: typeof fs;
		module: typeof module;
		path: typeof path;
		url: typeof url;
	}) => string;
}

interface TsrsPackageJson {
	tsrs?: { typescriptVersion?: string };
	version: string;
}

export function getTypeScriptBackend(): TypeScriptBackend {
	const name = env[environmentVariable];
	switch (name) {
		case "":
		case "tsgo":
		case undefined:
			return {};
		case "tsrs":
			return getTsrsBackend();
		default:
			throw new Error(
				`${environmentVariable} must be "tsgo" or "tsrs", but is "${name}".`,
			);
	}
}

function getTsrsBackend(): TypeScriptBackend {
	const require = createRequire(import.meta.url);
	let packageJsonPath: string;
	try {
		packageJsonPath = require.resolve("tsrs/package.json");
	} catch (error) {
		throw new Error(
			`${environmentVariable} is "tsrs", but the tsrs package is not installed.`,
			{ cause: error },
		);
	}

	// Neither side of the API checks the other's protocol version, and it can
	// change between any two TypeScript versions: it did from 7.1.1-rc to 7.1.2.
	// The file is read each time, as tsrs may be updated during a watch session.
	const { tsrs, version } = JSON.parse(
		fs.readFileSync(packageJsonPath).toString(),
	) as TsrsPackageJson;
	if (tsrs?.typescriptVersion !== typescriptVersion) {
		throw new Error(
			`tsrs ${version} ports TypeScript ${tsrs?.typescriptVersion ?? "(unknown)"}, but this version of Flint needs a tsrs that ports TypeScript ${typescriptVersion}.`,
		);
	}

	const { default: getExePath } = require(
		path.join(path.dirname(packageJsonPath), "lib/getExePath.js"),
	) as GetExePathModule;

	return {
		cacheKey: [`tsrs@${version}`, ...getTsrsSettings()].join(" "),
		executablePath: getExePath({ fs, module, path, url }),
	};
}

/**
 * Settings that tsrs reads from the environment, some of which change its results.
 */
function getTsrsSettings(): string[] {
	return Object.entries(env)
		.filter(([name]) => name.startsWith("TSRS_"))
		.map(([name, value]) => `${name}=${value}`)
		.toSorted();
}
