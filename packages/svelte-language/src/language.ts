import { parse, type AST } from "svelte/compiler";

import type { LanguageReports, SourceFileWithLineMap } from "@flint.fyi/core";
import { setTSExtraSupportedExtensions } from "@flint.fyi/ts-patch";
import {
	createVolarBasedLanguage,
	type VolarLanguage,
} from "@flint.fyi/volar-language";

import { extractDirectives } from "./extractDirectives.ts";
import {
	errorToLanguageReport,
	virtualCodeReports,
	volarLanguagePlugin,
} from "./volarLanguagePlugin.ts";

setTSExtraSupportedExtensions([".svelte"]);

export interface SvelteServices {
	svelte: {
		ast: AST.Root;
		sourceText: string;
	};
}

export const svelteLanguage: VolarLanguage<SvelteServices> =
	createVolarBasedLanguage<SvelteServices>((ts, options) => {
		return {
			createFile({ sourceFile, sourceScript }) {
				const sourceText = sourceScript.snapshot.getText(
					0,
					sourceScript.snapshot.getLength(),
				);
				const source: SourceFileWithLineMap = { text: sourceText };
				const virtualCode = sourceScript.generated.root;
				const reports: LanguageReports = [];
				const codegenReport = virtualCodeReports.get(virtualCode);
				if (codegenReport != null) {
					reports.push(codegenReport);
				}

				let ast: AST.Root;
				try {
					ast = parse(sourceText, {
						loose: true,
						modern: true,
					});
				} catch (error) {
					reports.unshift(errorToLanguageReport(sourceFile.fileName, error));
					return {
						firstStatementPosition: sourceText.length,
						getLanguageReports() {
							return reports;
						},
					};
				}

				return {
					directives: extractDirectives(ast, source),
					extraContext: {
						svelte: {
							ast,
							sourceText,
						},
					},
					firstStatementPosition: Math.min(
						...[
							ast.fragment.nodes.find(
								(node) =>
									node.type !== "Comment" &&
									(node.type !== "Text" || !!node.data.trim().length),
							)?.start,
							ast.module?.start,
							ast.instance?.start,
							ast.css?.start,
							ast.options?.start,
							sourceText.length,
						].filter((pos) => typeof pos === "number"),
					),
					getLanguageReports() {
						return reports;
					},
				};
			},
			languagePlugins: [volarLanguagePlugin(ts, options)],
		};
	});
