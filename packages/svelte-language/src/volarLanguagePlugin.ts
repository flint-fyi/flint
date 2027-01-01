import url from "node:url";

import { decode } from "@jridgewell/sourcemap-codec";
import {
	forEachEmbeddedCode,
	type CodeMapping,
	type LanguagePlugin,
	type VirtualCode,
} from "@volar/language-core";
import { dirname } from "pathe";
import type { CompileError } from "svelte/compiler";
import { internalHelpers, svelte2tsx } from "svelte2tsx";
import type ts from "typescript";
import type { CreateProgramOptions } from "typescript";

import {
	getPositionOfColumnAndLine,
	type LanguageReport,
	type SourceFileWithLineMap,
} from "@flint.fyi/core";

const sveltePath = dirname(
	url.fileURLToPath(import.meta.resolve("svelte/package.json")),
);
const svelte2tsxPath = dirname(
	url.fileURLToPath(import.meta.resolve("svelte2tsx/package.json")),
);

export function volarLanguagePlugin(
	typescript: typeof ts,
	options: CreateProgramOptions,
): LanguagePlugin<string> {
	const cwd =
		typeof options.options.configFilePath === "string"
			? dirname(options.options.configFilePath)
			: (options.host ?? typescript.sys).getCurrentDirectory();
	return {
		createVirtualCode(fileName, languageId, snapshot) {
			if (languageId !== "svelte") {
				return;
			}
			return {
				codegenStacks: [],
				embeddedCodes: [
					getEmbeddedTsCode(
						typescript,
						cwd,
						fileName,
						snapshot.getText(0, snapshot.getLength()),
					),
				],
				id: "root",
				languageId,
				mappings: [],
				snapshot,
			};
		},
		getLanguageId(fileName) {
			if (fileName.endsWith(".svelte")) {
				return "svelte";
			}
			return;
		},
		typescript: {
			extraFileExtensions: [
				{
					extension: "svelte",
					isMixedContent: true,
					scriptKind: typescript.ScriptKind.Deferred,
				},
			],
			getServiceScript(root) {
				for (const code of forEachEmbeddedCode(root)) {
					if (code.id === "tsx") {
						return code.languageId === "javascript"
							? {
									code,
									extension: ".js",
									scriptKind: typescript.ScriptKind.JS,
								}
							: {
									code,
									extension: ".ts",
									scriptKind: typescript.ScriptKind.TS,
								};
					}
				}
				return;
			},
		},
		updateVirtualCode(fileName, virtualCode, snapshot) {
			virtualCode.snapshot = snapshot;
			virtualCode.embeddedCodes = [
				getEmbeddedTsCode(
					typescript,
					cwd,
					fileName,
					snapshot.getText(0, snapshot.getLength()),
				),
			];
			return virtualCode;
		},
	};
}

export const virtualCodeReports: WeakMap<VirtualCode, LanguageReport> =
	new WeakMap<VirtualCode, LanguageReport>();

export function errorToLanguageReport(error: unknown): LanguageReport {
	if (typeof error !== "object" || error == null) {
		return {
			kind: "syntax",
			source: "svelte",
			text: "Unknown error",
		};
	}
	const svelteError = isSvelteCompileError(error) ? error : null;
	const res: LanguageReport = {
		kind: "syntax",
		source: "svelte",
		text:
			"message" in error && typeof error.message === "string"
				? error.message
				: "Codegen error",
	};
	if (svelteError?.start != null) {
		res.range = {
			begin: svelteError.start.character,
			end: svelteError.end?.character ?? svelteError.start.character,
		};
	}
	if ("code" in error && typeof error.code === "string") {
		res.code = error.code;
	}
	return res;
}

// https://github.com/sveltejs/svelte/blob/4d8f99a2709e3c02e48d8bc6c77458f4ba49d0e3/packages/svelte/src/compiler/utils/compile_diagnostic.js#L51
function isSvelteCompileError(error: object): error is CompileError {
	return (
		"start" in error &&
		typeof (error as Record<string, unknown>).start === "object" &&
		(error as Record<string, unknown>).start !== null &&
		"character" in (error as { start: object }).start &&
		typeof (error as { start: { character: unknown } }).start.character ===
			"number"
	);
}

// adapted from https://github.com/withastro/astro/blob/a19140fd11efbc635a391d176da54b0dc5e4a99c/packages/language-tools/ts-plugin/src/astro2tsx.ts
function getEmbeddedTsCode(
	typescript: typeof ts,
	cwd: string,
	fileName: string,
	text: string,
): VirtualCode {
	const svelteTsxFiles = internalHelpers.get_global_types(
		typescript.sys,
		false,
		sveltePath,
		svelte2tsxPath,
		cwd,
	);
	try {
		const tsx = svelte2tsx(text, {
			filename: fileName,
			isTsFile: "infer",
			mode: "ts",
		});
		const v3Mappings = decode(tsx.map.mappings);
		const sourceTextWithLineMap: SourceFileWithLineMap = {
			text,
		};
		const serviceTextWithLineMap: SourceFileWithLineMap = {
			text: tsx.code,
		};
		const mappings: CodeMapping[] = [];

		let current: null | {
			genOffset: number;
			sourceOffset: number;
		} = null;

		for (const [genLine, segments] of v3Mappings.entries()) {
			for (const segment of segments) {
				const genCharacter = segment[0];
				const genOffset = getPositionOfColumnAndLine(serviceTextWithLineMap, {
					column: genCharacter,
					line: genLine,
				});
				if (current != null) {
					let length = genOffset - current.genOffset;
					const sourceText = text.slice(
						current.sourceOffset,
						current.sourceOffset + length,
					);
					const genText = tsx.code.slice(
						current.genOffset,
						current.genOffset + length,
					);
					if (sourceText !== genText) {
						length = 0;
						for (let i = 0; i < genOffset - current.genOffset; i++) {
							if (sourceText[i] === genText[i]) {
								length = i + 1;
							} else {
								break;
							}
						}
					}
					if (length > 0) {
						const lastMapping = mappings.at(-1);
						// mappings always contain one range
						/* eslint-disable @typescript-eslint/no-non-null-assertion */
						if (
							lastMapping &&
							current.genOffset ===
								lastMapping.generatedOffsets[0]! + lastMapping.lengths[0]! &&
							current.sourceOffset ===
								lastMapping.sourceOffsets[0]! + lastMapping.lengths[0]!
						) {
							lastMapping.lengths[0]! += length;
							/* eslint-enable @typescript-eslint/no-non-null-assertion */
						} else {
							mappings.push({
								data: {
									completion: true,
									format: false,
									navigation: true,
									semantic: true,
									structure: false,
									verification: true,
								},
								generatedOffsets: [current.genOffset],
								lengths: [length],
								sourceOffsets: [current.sourceOffset],
							});
						}
					}
					current = null;
				}
				if (segment[2] != null && segment[3] != null) {
					const sourceOffset = getPositionOfColumnAndLine(
						sourceTextWithLineMap,
						{
							column: segment[3],
							line: segment[2],
						},
					);
					current = {
						genOffset,
						sourceOffset,
					};
				}
			}
		}

		const codeWithTypes =
			tsx.code +
			"\n\n" +
			svelteTsxFiles.map((p) => `import ${JSON.stringify(p)}`).join("\n");

		return {
			embeddedCodes: [],
			id: "tsx",
			languageId: tsx.isTsFile ? "typescript" : "javascript",
			mappings,
			snapshot: {
				getChangeRange() {
					return;
				},
				getLength() {
					return codeWithTypes.length;
				},
				getText(start, end) {
					return codeWithTypes.slice(start, end);
				},
			},
		};
	} catch (error) {
		const report = errorToLanguageReport(error);
		const code: VirtualCode = {
			embeddedCodes: [],
			id: "tsx",
			languageId: "typescript",
			mappings: [],
			snapshot: {
				getChangeRange() {
					return;
				},
				getLength() {
					return 0;
				},
				getText() {
					return "";
				},
			},
		};

		virtualCodeReports.set(code, report);
		return code;
	}
}
