import type { Mapper as VolarMapper } from "@volar/language-core";
import { NodeTypes, parse as vueParse, type RootNode } from "@vue/compiler-dom";
import {
	createVueLanguagePlugin,
	createParsedCommandLine as createVueParsedCommandLine,
	createParsedCommandLineByJson as createVueParsedCommandLineByJson,
	tsCodegen,
	VueVirtualCode,
} from "@vue/language-core";
import type { Identifier, Node } from "typescript";

import type { CharacterReportRange } from "@flint.fyi/core";
import { setTSExtraSupportedExtensions } from "@flint.fyi/ts-patch";
import { assert, nullThrows } from "@flint.fyi/utils";
import {
	createVolarBasedLanguage,
	type VolarLanguage,
} from "@flint.fyi/volar-language";

import { extractTemplateDirectives } from "./extractTemplateDirectives.ts";
import { vueParsingErrorsToLanguageReports } from "./vueParsingErrorsToLanguageReports.ts";

setTSExtraSupportedExtensions([".vue"]);

export interface VueServices {
	vue: {
		codegen: VueCodegen;
		map: VolarMapper;
		sfc: RootNode;
		virtualCode: VueVirtualCode;
	};
}

type VueCodegen =
	typeof tsCodegen extends WeakMap<WeakKey, infer V> ? V : never;

export const vueLanguage: VolarLanguage<VueServices> = createVolarBasedLanguage(
	(ts, options) => {
		const { configFilePath } = options.options;
		const host = options.host
			? {
					...options.host,
					useCaseSensitiveFileNames: options.host.useCaseSensitiveFileNames(),
				}
			: ts.sys;
		const vueCompilerOptions = (
			typeof configFilePath === "string"
				? createVueParsedCommandLine(
						ts,
						host,
						configFilePath.replaceAll("\\", "/"),
					)
				: createVueParsedCommandLineByJson(
						ts,
						host,
						host.getCurrentDirectory(),
						{},
					)
		).vueOptions;

		return {
			createFile({
				data,
				serviceScript,
				sourceFile,
				sourceScript,
				volarLanguage,
			}) {
				const sourceText = sourceScript.snapshot.getText(
					0,
					sourceScript.snapshot.getLength(),
				);
				const virtualCode = sourceScript.generated.root;
				assert(
					virtualCode instanceof VueVirtualCode,
					"Expected sourceScript.generated.root to be VueServiceCode",
				);

				const codegen = nullThrows(
					tsCodegen.get(virtualCode.ir),
					`tsCodegen for ${data.filePathAbsolute} is undefined`,
				);

				const map = volarLanguage.maps.get(serviceScript.code, sourceScript);

				const sfcAst = vueParse(sourceText, {
					comments: true,
					expressionPlugins: ["typescript"],
					onError: () => {
						// We ignore errors because virtual code already provides them,
						// and it also provides them with sourceText-based locations,
						// so we don't have to remap them. Oh, and it also contains errors from
						// other blocks rather than only <template> as well.
						// If we don't provide this callback, @vue/compiler-core will throw.
					},
					parseMode: "html",
				});

				return {
					// TODO: extract directives from other blocks too
					directives: extractTemplateDirectives(sfcAst),
					extraContext: {
						vue: {
							codegen,
							map,
							sfc: sfcAst,
							virtualCode,
						},
					},
					firstStatementPosition:
						sfcAst.children.find((c) => c.type !== NodeTypes.COMMENT)?.loc.start
							.offset ?? sourceText.length,
					getLanguageReports(currentDirectory) {
						return vueParsingErrorsToLanguageReports(
							sourceFile.fileName.slice(
								sourceFile.fileName.startsWith("./")
									? 2
									: currentDirectory.length + 1,
							),
							virtualCode.vueSfc?.errors ?? [],
						);
					},
					// @vue/language-core's ref-unwrapping output is an implementation detail.
					// The identifier maps to source, but the wrapper's endpoints do not.
					// This exception must remain exact; there's no guarantee this will hold for any other future shape.
					// Fixes continue to use the true mapping because they only mutate real code.
					getReportRange(range): CharacterReportRange | undefined {
						const argument = ts.forEachChild(
							sourceFile,
							function findUnwrapArgument(node: Node): Identifier | undefined {
								if (
									node.getStart(sourceFile) > range.begin ||
									node.end < range.end
								) {
									return undefined;
								}
								if (
									node.getStart(sourceFile) !== range.begin ||
									node.end !== range.end ||
									!ts.isElementAccessExpression(node)
								) {
									return ts.forEachChild(node, findUnwrapArgument);
								}
								const call = node.expression;
								if (
									node.questionDotToken ||
									!ts.isNumericLiteral(node.argumentExpression) ||
									node.argumentExpression.text !== "0" ||
									!ts.isCallExpression(call) ||
									!ts.isIdentifier(call.expression) ||
									call.expression.text !== "__VLS_unwrap" ||
									call.questionDotToken ||
									call.typeArguments ||
									call.arguments.length !== 2
								) {
									return undefined;
								}
								const [value, brand] = call.arguments;
								if (
									!value ||
									!ts.isIdentifier(value) ||
									brand?.getText(sourceFile) !==
										`{} as import('${vueCompilerOptions.lib}').Ref<unknown>`
								) {
									return undefined;
								}
								return value;
							},
						);
						return argument
							? { begin: argument.getStart(sourceFile), end: argument.end }
							: undefined;
					},
				};
			},
			languagePlugins: [
				createVueLanguagePlugin<string>(
					ts,
					options.options,
					vueCompilerOptions,
					(id) => id,
				),
			],
		};
	},
);
