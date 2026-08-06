import type {
	Language as VolarCoreLanguage,
	LanguagePlugin as VolarLanguagePlugin,
	Mapper as VolarMapper,
	SourceScript as VolarSourceScript,
	VirtualCode as VolarVirtualCode,
} from "@volar/language-core";
import type { TypeScriptServiceScript as VolarTypeScriptServiceScript } from "@volar/typescript";
import { proxyCreateProgram } from "@volar/typescript/lib/node/proxyCreateProgram.js";
import {
	getPreEmitDiagnostics,
	SyntaxKind,
	type CreateProgramOptions,
	type Program,
} from "typescript";
import type ts from "typescript";

import {
	createLanguage,
	DirectivesCollector,
	getColumnAndLineOfPosition,
	isSuggestionForFiles,
	type CharacterReportRange,
	type FileAboutData,
	type FileReport,
	type Language,
	type LanguageFileCacheImpacts,
	type LanguageReports,
	type NormalizedReportRangeObject,
	type RuleContext,
	type RuleReport,
	type SourceFileWithLineMap,
} from "@flint.fyi/core";
import {
	setTSProgramCreationProxy,
	setTSScriptKindProvider,
} from "@flint.fyi/ts-patch";
import {
	convertTypeScriptDiagnosticToLanguageReport,
	createNodeVisitorsForFile,
	extractDirectivesFromTypeScriptFile,
	runNodeVisitorSubscriptions,
	setVolarCreateFile,
	throwUnknownLanguageExtension,
	typescriptLanguage,
	type AST,
	type Checker,
	type ExtractedDirective,
	type TypeScriptFileServices,
	type TypeScriptNodesByName,
} from "@flint.fyi/typescript-language";
import { assert, FlintAssertionError, nullThrows } from "@flint.fyi/utils";

import packageJson from "../package.json" with { type: "json" };

type VolarLanguagePluginInitializer<FileServices extends object> = (
	typescript: typeof ts,
	options: CreateProgramOptions,
) => {
	createFile: VolarBasedLanguageCreateFile<FileServices>;
	languagePlugins: VolarLanguagePlugin<string>[];
};

const stateSymbol = Symbol.for("@flint.fyi/volar-language/state");

const globalTyped = globalThis as typeof globalThis & {
	[stateSymbol]?: {
		packageVersion: string;
		pluginInitializers: Set<VolarLanguagePluginInitializer<object>>;
	};
};
assert(
	globalTyped[stateSymbol] == null,
	`Two different versions of ${packageJson.name} are imported: ${packageJson.version} and ${globalTyped[stateSymbol]?.packageVersion}`,
);
const { pluginInitializers } = (globalTyped[stateSymbol] = {
	packageVersion: packageJson.version,
	pluginInitializers: new Set(),
});

export interface VolarBasedLanguageCreateFileContext {
	data: FileAboutData;
	program: Program;
	serviceScript: VolarTypeScriptServiceScript;
	sourceFile: AST.SourceFile;
	sourceScript: VolarSourceScript<string> & {
		generated: NonNullable<VolarSourceScript<string>["generated"]>;
	};
	volarLanguage: VolarCoreLanguage;
}

type ProxiedTSProgram = Program & {
	[stateSymbol]?:
		| undefined
		| {
				volarLanguage: VolarCoreLanguage<string>;
		  };
};

type VolarBasedLanguageCreateFile<FileServices extends object> = (
	ctx: VolarBasedLanguageCreateFileContext,
) => {
	cache?: LanguageFileCacheImpacts;
	directives?: ExtractedDirective[];
	extraContext?: FileServices;
	firstStatementPosition: number;
	getLanguageReports?: (currentDirectory: string) => LanguageReports;
	getReportRange?: (
		range: CharacterReportRange,
	) => CharacterReportRange | undefined;
	reports?: FileReport[];
};

type VolarLanguagePluginWithCreateFile = VolarLanguagePlugin & {
	[stateSymbol]?:
		| undefined
		| {
				createFile: VolarBasedLanguageCreateFile<object>;
		  };
};

/**
 * The Volar.js language of the program being created.
 * Each program creation sets it to the language an earlier creation set up for the same project,
 * and `proxyCreateProgram`'s `setup` sets it when that project gets a new language.
 * It's cleared once that program creation returns or throws.
 */
let activeVolarLanguage: undefined | VolarCoreLanguage<string>;

/**
 * Gets the script kind of a file's Volar.js service script, such as TSX for `.astro` files.
 * `proxyCreateProgram` sets that kind on the source files TypeScript's document registry caches,
 * and the registry asserts that every later lookup of a file asks for its cached kind.
 * Volar.js's `decorateLanguageServiceHost` overrides `getScriptKind` the same way.
 */
function getVolarScriptKind(
	fileName: string,
	host: ts.LanguageServiceHost,
): ts.ScriptKind | undefined {
	if (
		!activeVolarLanguage?.plugins.some((plugin) =>
			plugin.typescript?.extraFileExtensions.some(({ extension }) =>
				fileName.endsWith(`.${extension}`),
			),
		)
	) {
		return;
	}

	const snapshot = host.getScriptSnapshot(fileName);
	if (!snapshot) {
		return;
	}

	const generated = activeVolarLanguage.scripts.set(
		fileName,
		snapshot,
	)?.generated;

	return generated?.languagePlugin.typescript?.getServiceScript(generated.root)
		?.scriptKind;
}

setTSScriptKindProvider(getVolarScriptKind);

/**
 * Makes a plugin return the virtual code it already generated for a script when asked again for the same text.
 * During each program creation, `getVolarScriptKind` and `proxyCreateProgram` both set each Volar.js script,
 * each with its own snapshot object, and Volar.js regenerates virtual code whenever the snapshot object changes.
 */
function reuseVirtualCodesOfUnchangedText(
	plugin: VolarLanguagePlugin<string>,
): void {
	const generated = new Map<string, { code: VolarVirtualCode; text: string }>();

	function reuse(
		scriptId: string,
		snapshot: ts.IScriptSnapshot,
		generate: () => undefined | VolarVirtualCode,
	): undefined | VolarVirtualCode {
		const text = snapshot.getText(0, snapshot.getLength());
		const existing = generated.get(scriptId);
		if (existing?.text === text) {
			return existing.code;
		}

		const code = generate();
		if (code) {
			generated.set(scriptId, { code, text });
		} else {
			generated.delete(scriptId);
		}
		return code;
	}

	const createVirtualCode = plugin.createVirtualCode?.bind(plugin);
	if (createVirtualCode) {
		plugin.createVirtualCode = (scriptId, languageId, snapshot, ctx) =>
			reuse(scriptId, snapshot, () =>
				createVirtualCode(scriptId, languageId, snapshot, ctx),
			);
	}

	const updateVirtualCode = plugin.updateVirtualCode?.bind(plugin);
	if (updateVirtualCode) {
		plugin.updateVirtualCode = (scriptId, virtualCode, snapshot, ctx) =>
			reuse(scriptId, snapshot, () =>
				updateVirtualCode(scriptId, virtualCode, snapshot, ctx),
			);
	}

	const disposeVirtualCode = plugin.disposeVirtualCode?.bind(plugin);
	plugin.disposeVirtualCode = (scriptId, virtualCode) => {
		generated.delete(scriptId);
		disposeVirtualCode?.(scriptId, virtualCode);
	};
}

/**
 * Volar.js's proxied `createProgram` for each original `createProgram`.
 * `proxyCreateProgram` keeps each project's language and parsed source files between program creations,
 * so creating it once lets rebuilds reuse virtual code for files that didn't change.
 * It's created again when another language registers, so its languages include every plugin.
 */
const volarCreatePrograms = new WeakMap<
	typeof ts.createProgram,
	{ createProgram: typeof ts.createProgram; initializers: number }
>();

setTSProgramCreationProxy((ts, createProgram) => {
	const existing = volarCreatePrograms.get(createProgram);
	if (existing?.initializers === pluginInitializers.size) {
		return existing.createProgram;
	}

	const volarCreateProgram = createVolarCreateProgram(ts, createProgram);
	volarCreatePrograms.set(createProgram, {
		createProgram: volarCreateProgram,
		initializers: pluginInitializers.size,
	});
	return volarCreateProgram;
});

function createVolarCreateProgram(
	typescript: typeof ts,
	createProgram: typeof ts.createProgram,
): typeof ts.createProgram {
	// Keyed the same way as proxyCreateProgram's states, which each own one language.
	const volarLanguages = new Map<
		string | undefined,
		VolarCoreLanguage<string>
	>();
	const getStateKey = (options: CreateProgramOptions): string | undefined =>
		typeof options.options.configFilePath === "string"
			? options.host?.getCanonicalFileName(options.options.configFilePath)
			: undefined;

	const createProgramProxy = new Proxy(createProgram, {
		apply(target, thisArg, [options]: [CreateProgramOptions]) {
			assert(options.host != null, "Expected options.host to be defined");
			const patchedGetSourceFile = options.host.getSourceFile.bind(
				options.host,
			);
			options.host.getSourceFile = (...args) => {
				try {
					return patchedGetSourceFile(...args);
				} catch (error) {
					if (error instanceof Error && error.message === "!!sourceScript") {
						throwUnknownLanguageExtension(args[0]);
					}
					throw error;
				}
			};
			return Reflect.apply(target, thisArg, [options]) as Program;
		},
	});

	const proxied = proxyCreateProgram(
		typescript,
		createProgramProxy,
		(typescript, options) => {
			const languagePlugins = Array.from(pluginInitializers, (initializer) =>
				initializer(typescript, options),
			).flatMap(({ createFile, languagePlugins }) =>
				languagePlugins.map((plugin) => {
					if (plugin.typescript == null) {
						return plugin;
					}

					(plugin as VolarLanguagePluginWithCreateFile)[stateSymbol] = {
						createFile,
					};

					const getServiceScript = plugin.typescript.getServiceScript.bind(
						plugin.typescript,
					);
					plugin.typescript.getServiceScript = (root) => {
						const script = getServiceScript(root);
						if (script == null) {
							return script;
						}
						return {
							...script,
							// Leading offset is useful for LanguageService [1], but we don't use it.
							// The Vue language plugin doesn't provide preventLeadingOffset [2], so we
							// have to provide it ourselves.
							//
							// [1] https://github.com/volarjs/volar.js/discussions/188
							// [2] https://github.com/vuejs/language-tools/blob/fd05a1c92c9af63e6af1eab926084efddf7c46c3/packages/language-core/lib/languagePlugin.ts#L113-L130
							preventLeadingOffset: true,
						};
					};

					reuseVirtualCodesOfUnchangedText(plugin);

					return plugin;
				}),
			);
			return {
				languagePlugins,
				setup: (language) => {
					volarLanguages.set(getStateKey(options), language);
					activeVolarLanguage = language;
				},
			};
		},
	);

	return new Proxy(proxied, {
		apply(target, thisArg, [options]: [CreateProgramOptions]) {
			const stateKey = getStateKey(options);
			// proxyCreateProgram calls setup before reading any file when it creates a new language.
			activeVolarLanguage = volarLanguages.get(stateKey);

			let program: ProxiedTSProgram;
			try {
				program = Reflect.apply(target, thisArg, [options]) as ProxiedTSProgram;
			} finally {
				activeVolarLanguage = undefined;
			}

			program[stateSymbol] ??= {
				volarLanguage: nullThrows(
					volarLanguages.get(stateKey),
					"Expected proxyCreateProgram to set up a Volar.js language",
				),
			};

			return program;
		},
	});
}

setVolarCreateFile((data, program, sourceFile) => {
	const volarLanguage = nullThrows(
		(program as ProxiedTSProgram)[stateSymbol]?.volarLanguage,
		"TypeScript wasn't proxied with Volar.js",
	);

	const sourceScript = volarLanguage.scripts.get(sourceFile.fileName);

	assert(
		sourceScript != null,
		`Volar.js source script for ${sourceFile.fileName} is undefined`,
	);
	assert(
		sourceScript.generated != null,
		`Volar.js sourceScript.generated for ${sourceFile.fileName} is undefined`,
	);
	assert(
		sourceScript.generated.languagePlugin.typescript != null,
		`Volar.js sourceScript.generated.languagePlugin.typescript for ${sourceFile.fileName} is undefined`,
	);

	const createFile = nullThrows(
		(
			sourceScript.generated.languagePlugin as VolarLanguagePluginWithCreateFile
		)[stateSymbol]?.createFile,
		`Volar.js language plugin for script (${sourceFile.fileName}) with language id ${sourceScript.generated.root.languageId} doesn't have __flintCreateFile property`,
	);

	const sourceText = sourceScript.snapshot.getText(
		0,
		sourceScript.snapshot.getLength(),
	);
	const sourceTextWithLineMap: SourceFileWithLineMap = {
		text: sourceText,
	};
	function normalizeSourceRange(
		range: CharacterReportRange,
	): NormalizedReportRangeObject {
		return {
			begin: getColumnAndLineOfPosition(sourceTextWithLineMap, range.begin),
			end: getColumnAndLineOfPosition(sourceTextWithLineMap, range.end),
		};
	}

	const serviceScript = nullThrows(
		sourceScript.generated.languagePlugin.typescript.getServiceScript(
			sourceScript.generated.root,
		),
		`Volar.js service script for ${sourceFile.fileName} is undefined`,
	);

	const map = volarLanguage.maps.get(serviceScript.code, sourceScript);
	const sortedMappings = map.mappings.toSorted((first, second) => {
		const [a] = first.generatedOffsets;
		const [b] = second.generatedOffsets;
		assert(a != null, "Expected generatedOffsets to have at least one element");
		assert(b != null, "Expected generatedOffsets to have at least one element");
		return a - b;
	});
	const {
		directives,
		extraContext,
		firstStatementPosition,
		getLanguageReports,
		getReportRange,
		reports,
	} = createFile({
		data,
		program,
		serviceScript,
		sourceFile,
		sourceScript: sourceScript as VolarSourceScript<string> & {
			generated: NonNullable<VolarSourceScript<string>["generated"]>;
		},
		volarLanguage,
	});

	const translatedDirectives = [...(directives ?? [])];

	for (const directive of extractDirectivesFromTypeScriptFile(sourceFile)) {
		const range = translateRange(
			map,
			directive.range.begin.raw,
			directive.range.end.raw,
		);
		if (range != null) {
			translatedDirectives.push({
				...directive,
				range: normalizeSourceRange(range),
			});
		}
	}

	const directivesCollector = new DirectivesCollector(firstStatementPosition);
	translatedDirectives.sort((a, b) => a.range.begin.raw - b.range.begin.raw);
	for (const { range, selection, type } of translatedDirectives) {
		directivesCollector.add(range, selection, type);
	}

	const collected = directivesCollector.collect();

	return {
		runFileVisitors(fileVisitors) {
			const visitors = createNodeVisitorsForFile(fileVisitors);
			if (!visitors) {
				return;
			}

			const { enter, exit, visit } = visitors;
			let lastMappingIdx = 0;

			const sourceFileEnter = enter?.[SyntaxKind.SourceFile];
			if (sourceFileEnter !== undefined) {
				runNodeVisitorSubscriptions(sourceFileEnter, sourceFile);
			}

			// Visit only statements that have a mapping to the source code
			// to avoid doing extra work
			Statements: for (const statement of sourceFile.statements) {
				while (true) {
					const currentMapping = sortedMappings[lastMappingIdx];
					if (currentMapping == null) {
						break Statements;
					}
					const currentMappingOffset = nullThrows(
						currentMapping.generatedOffsets[0],
						"Expected mapping to have at least one generated offset",
					);
					const currentMappingLength = nullThrows(
						currentMapping.generatedLengths?.[0] ?? currentMapping.lengths[0],
						"Expected mapping to have at least one length",
					);
					if (
						currentMappingLength === 0 ||
						statement.pos >= currentMappingOffset + currentMappingLength
					) {
						lastMappingIdx++;
						continue;
					}
					if (statement.end <= currentMappingOffset) {
						continue Statements;
					}
					break;
				}

				visit(statement);
			}
			visit(sourceFile.endOfFileToken);

			const sourceFileExit = exit?.[SyntaxKind.SourceFile];
			if (sourceFileExit !== undefined) {
				runNodeVisitorSubscriptions(sourceFileExit, sourceFile);
			}
		},
		// TODO: cache
		about: {
			...data,
			sourceText,
		},
		adjustReportRange(range, kind) {
			if (range.begin < 0) {
				return {
					begin: -range.begin,
					end: range.end,
				};
			}
			const translated = translateRange(map, range.begin, range.end);
			if (translated || kind !== "report") {
				return translated;
			}
			const reportRange = getReportRange?.(range);
			return reportRange
				? translateRange(map, reportRange.begin, reportRange.end)
				: null;
		},
		directives: collected.directives,
		getLanguageReports(host) {
			const currentDirectory = host.getCurrentDirectory();
			const syntacticDiagnostics = new Set<ts.Diagnostic>(
				program.getSyntacticDiagnostics(sourceFile),
			);
			return [
				...getPreEmitDiagnostics(program, sourceFile).map((diagnostic) =>
					convertTypeScriptDiagnosticToLanguageReport(
						{
							...diagnostic,
							// Volar only patches diagnostic.file.text with the original source when the
							// generated code has a leading offset (a length-preserving in-place swap).
							// We set preventLeadingOffset, so we supply the source text ourselves.
							// https://github.com/volarjs/volar.js/blob/4a9d25d797d08d9c149bebf0f52ac5e172f4757d/packages/typescript/lib/node/transform.ts#L96-L107
							file: diagnostic.file
								? {
										fileName: diagnostic.file.fileName,
										text: sourceText,
									}
								: diagnostic.file,
						},
						currentDirectory,
						syntacticDiagnostics.has(diagnostic) ? "syntax" : "semantic",
					),
				),
				...(getLanguageReports?.(currentDirectory) ?? []),
			];
		},

		reports: [...collected.reports, ...(reports ?? [])],
		services: {
			filePath: data.filePath,
			program,
			sourceFile,
			typeChecker: program.getTypeChecker() as Checker,
			...extraContext,
		},
	};
});

export type VolarLanguage<FileServices extends object> = Language<
	TypeScriptNodesByName,
	Partial<FileServices> & TypeScriptFileServices
>;

export function createVolarBasedLanguage<FileServices extends object>(
	initializer: VolarLanguagePluginInitializer<FileServices>,
): VolarLanguage<FileServices> {
	pluginInitializers.add(initializer);
	return {
		...createLanguage<
			TypeScriptNodesByName,
			Partial<FileServices> & TypeScriptFileServices
		>({
			about: {
				name: "Volar.js-based language",
			},
			createFileFactory() {
				throw new FlintAssertionError(
					"Volar.js based language should never be called directly",
				);
			},
		}),
		createRule: (ruleDefinition) => {
			return {
				...ruleDefinition,
				language: typescriptLanguage,
			};
		},
	};
}

export function reportSourceCode<T extends string>(
	context: RuleContext<T>,
	report: RuleReport<T>,
): void {
	context.report({
		...report,
		fix: (report.fix && !Array.isArray(report.fix)
			? [report.fix]
			: report.fix
		)?.map((change) => ({
			...change,
			range: sourceCodeRange(change.range),
		})),
		range: sourceCodeRange(report.range),
		suggestions: report.suggestions
			?.map((suggestion) => {
				if (isSuggestionForFiles(suggestion)) {
					// TODO: support cross-file suggestions
					return null;
				}
				return {
					...suggestion,
					range: sourceCodeRange(suggestion.range),
				};
			})
			.filter((s) => s != null),
	});
}
function sourceCodeRange(range: CharacterReportRange): CharacterReportRange {
	return {
		begin: -range.begin,
		end: range.end,
	};
}

function translateRange(
	map: VolarMapper,
	serviceBegin: number,
	serviceEnd: number,
): null | { begin: number; end: number } {
	for (const [begin, end] of map.toSourceRange(
		serviceBegin,
		serviceEnd,
		true,
	)) {
		if (begin === end) {
			continue;
		}
		return { begin, end };
	}
	return null;
}
