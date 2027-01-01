import { getTypesPackageName } from "typescript";

import { fetchPackageText } from "./fetchPackageText.ts";

const aliasPattern = /^npm:(@?[^@]+)(?:@(.+))?$/;
const declarationPattern = /\.d\.(?:[^./]+\.)?[cm]?ts$/;
const packageNamePattern = /^(?:@[\w-][\w.-]*\/)?\w[\w.-]*$/;

export interface PackageManifest {
	dependencies?: Record<string, string>;
	optionalDependencies?: Record<string, string>;
	peerDependencies?: Record<string, string>;
}

export interface TypesPackage {
	fileNames: string[];
	installName: string;
	manifest: PackageManifest;
	manifestText: string;
	url: string;
}

/**
 * Finds the npm package with a dependency's types: itself, or else its `@types` package.
 * Without a version range in `dependencies`, the latest version is used.
 */
export async function fetchTypesPackage(
	name: string,
	dependencies: Partial<Record<string, string>>,
	signal: AbortSignal,
): Promise<TypesPackage | undefined> {
	// Path aliases, such as "~/file" and "@/file", aren't packages.
	if (!packageNamePattern.test(name)) {
		return undefined;
	}

	const typesName = getTypesPackageName(name);
	const hasOnlyTypes =
		name === "node" || (!(name in dependencies) && typesName in dependencies);

	return (
		(hasOnlyTypes
			? undefined
			: await fetchPackage(name, dependencies[name], signal)) ??
		(await fetchPackage(typesName, dependencies[typesName], signal))
	);
}

async function fetchJson<Data>(
	url: string,
	signal: AbortSignal,
): Promise<Data | undefined> {
	const text = await fetchPackageText(url, signal);

	return text === undefined ? undefined : (JSON.parse(text) as Data);
}

async function fetchPackage(
	installName: string,
	range = "latest",
	signal: AbortSignal,
): Promise<TypesPackage | undefined> {
	const alias = aliasPattern.exec(range);
	const name = alias?.[1] ?? installName;
	if (!packageNamePattern.test(name)) {
		return undefined;
	}

	const specifier = encodeURIComponent(alias ? alias[2] || "latest" : range);
	const apiUrl = `https://data.jsdelivr.com/v1/packages/npm/${name}`;
	const resolved = await fetchJson<{ version: null | string }>(
		`${apiUrl}/resolved?specifier=${specifier}`,
		signal,
	);
	if (!resolved?.version) {
		return undefined;
	}

	const listing = await fetchJson<{ files: { name: string }[] }>(
		`${apiUrl}@${resolved.version}?structure=flat`,
		signal,
	);
	const fileNames = listing?.files
		.map((file) => file.name)
		.filter((fileName) => declarationPattern.test(fileName));
	if (!fileNames?.length) {
		return undefined;
	}

	const url = `https://cdn.jsdelivr.net/npm/${name}@${resolved.version}`;
	const manifestText = await fetchPackageText(`${url}/package.json`, signal);

	return manifestText === undefined
		? undefined
		: {
				fileNames,
				installName,
				manifest: JSON.parse(manifestText) as PackageManifest,
				manifestText,
				url,
			};
}
