import {
	JsTyping,
	ModuleKind,
	ModuleResolutionKind,
	parsePackageName,
	preProcessFile,
	resolveModuleName,
	type ModuleResolutionHost,
} from "typescript";

import { fetchPackageText } from "./fetchPackageText.ts";
import { fetchTypesPackage, type TypesPackage } from "./fetchTypesPackage.ts";
import type { PlaygroundFile } from "./types.ts";

const commonJSFilePattern = /\.c[jt]s$/;
const loadTimeout = 15_000;

interface InstalledPackage extends TypesPackage {
	directory: string;
}

interface SourceFile {
	owner?: InstalledPackage;
	path: string;
	text: string;
}

/**
 * Loads the declaration files that npm imports need, laid out as in node_modules.
 * Only files reachable from the imports are downloaded.
 * Types that can't load in time are left out, so linting continues without them.
 */
export async function loadPackageTypes(
	files: readonly PlaygroundFile[],
	directory: string,
): Promise<Map<string, string>> {
	const signal = AbortSignal.timeout(loadTimeout);
	const installed = new Map<string, InstalledPackage>();
	const loaded = new Map<string, string>();
	const owners = new Map<string, InstalledPackage>();
	const requested = new Set<string>();
	const host: ModuleResolutionHost = {
		fileExists: (path) => loaded.has(path) || owners.has(path),
		readFile: (path) => loaded.get(path),
	};

	function findInstalled(
		name: string,
		owner: InstalledPackage | undefined,
	): InstalledPackage | undefined {
		return (
			(owner && installed.get(`${owner.directory}/node_modules/${name}`)) ??
			installed.get(`${directory}/node_modules/${name}`)
		);
	}

	function install(
		typesPackage: TypesPackage,
		owner: InstalledPackage | undefined,
	): void {
		const existing = findInstalled(typesPackage.installName, owner);
		if (existing?.url === typesPackage.url) {
			return;
		}

		const parent = existing && owner ? owner.directory : directory;
		const installedPackage = {
			...typesPackage,
			directory: `${parent}/node_modules/${typesPackage.installName}`,
		};

		installed.set(installedPackage.directory, installedPackage);
		loaded.set(
			`${installedPackage.directory}/package.json`,
			typesPackage.manifestText,
		);
		for (const fileName of typesPackage.fileNames) {
			owners.set(installedPackage.directory + fileName, installedPackage);
		}
	}

	async function fetchDependencies(
		sourceFiles: SourceFile[],
	): Promise<(() => void)[]> {
		const dependencies = new Map<string, () => Promise<() => void>>();

		for (const { owner, path, text } of sourceFiles) {
			for (const specifier of getSpecifiers(path, text)) {
				const name = parsePackageName(specifier).packageName;
				const key = `${owner?.directory ?? ""} ${name}`;
				if (
					specifier.startsWith(".") ||
					name === owner?.installName ||
					requested.has(key)
				) {
					continue;
				}

				requested.add(key);
				dependencies.set(key, async () => {
					// Peer dependencies share the version that's already installed.
					const { dependencies, optionalDependencies, peerDependencies } =
						owner?.manifest ?? {};
					const ranges = { ...optionalDependencies, ...dependencies };
					if (!(name in ranges) && findInstalled(name, owner)) {
						return () => undefined;
					}

					const typesPackage = await fetchTypesPackage(
						name,
						{ ...peerDependencies, ...ranges },
						signal,
					);

					return () => {
						if (typesPackage) {
							install(typesPackage, owner);
						}
					};
				});
			}
		}

		return await Promise.all(
			[...dependencies.values()].map((fetchDependency) => fetchDependency()),
		);
	}

	let sourceFiles: SourceFile[] = files.map((file) => ({
		path: `${directory}/${file.name}`,
		text: file.code,
	}));

	while (sourceFiles.length) {
		// Installing in import order, rather than as fetches finish, keeps the layout stable.
		for (const installDependency of await fetchDependencies(sourceFiles)) {
			installDependency();
		}

		const paths = new Set(
			sourceFiles.flatMap(({ path, text }) =>
				resolveSpecifiers(path, getSpecifiers(path, text), host),
			),
		);

		const loadedFiles = await Promise.all(
			[...paths].map(async (path): Promise<SourceFile | undefined> => {
				const owner = owners.get(path);
				if (!owner || loaded.has(path)) {
					return undefined;
				}

				const text = await fetchPackageText(
					owner.url + path.slice(owner.directory.length),
					signal,
				);

				return text === undefined ? undefined : { owner, path, text };
			}),
		);

		sourceFiles = loadedFiles.filter((file) => file !== undefined);
		for (const { path, text } of sourceFiles) {
			loaded.set(path, text);
		}
	}

	return loaded;
}

/**
 * Lists the modules and files a file refers to, with Node.js modules as "node".
 */
function getSpecifiers(path: string, text: string): string[] {
	const { importedFiles, referencedFiles, typeReferenceDirectives } =
		preProcessFile(text, true, /\.[cm]?jsx?$/.test(path));

	return [
		...[...importedFiles, ...typeReferenceDirectives].map(({ fileName }) =>
			JsTyping.nonRelativeModuleNameForTypingCache(fileName),
		),
		...referencedFiles.map(({ fileName }) =>
			fileName.startsWith(".") ? fileName : `./${fileName}`,
		),
	];
}

function resolveSpecifiers(
	path: string,
	specifiers: string[],
	host: ModuleResolutionHost,
): string[] {
	const modes = commonJSFilePattern.test(path)
		? [ModuleKind.CommonJS, ModuleKind.ESNext]
		: [ModuleKind.ESNext];

	return specifiers.flatMap((specifier) =>
		modes.flatMap(
			(mode) =>
				resolveModuleName(
					specifier,
					path,
					{
						module: ModuleKind.Preserve,
						moduleResolution: ModuleResolutionKind.Bundler,
					},
					host,
					undefined,
					undefined,
					mode as ModuleKind.CommonJS | ModuleKind.ESNext,
				).resolvedModule?.resolvedFileName ?? [],
		),
	);
}
