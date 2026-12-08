import { toRootedFilePath } from "typescript-native/path";
import type { Diagnostic } from "typescript-native/sync";

import {
	getColumnAndLineOfPosition,
	type FileAboutData,
	type LanguageFile,
	type LanguageFileDefinition,
	type LanguageReports,
	type LinterHost,
} from "@flint.fyi/core";

import { convertTypeScriptDiagnosticToLanguageReport } from "./convertTypeScriptDiagnosticToLanguageReport.ts";
import { getMappedSourceFiles } from "./getMappedSourceFiles.ts";
import { getTypeScriptDiagnostics } from "./getTypeScriptDiagnostics.ts";
import { isInferredProject } from "./isInferredProject.ts";
import type * as AST from "./types/ast.ts";
import type { TypeScriptFileServices } from "./types/services.ts";

type ContentMappedLanguageFileDefinition =
	LanguageFileDefinition<TypeScriptFileServices> & {
		__contentMapperLanguageReports: LanguageReports;
	};

export function getTypeScriptLanguageReports(
	file: LanguageFile<TypeScriptFileServices>,
	host: LinterHost,
): LanguageReports {
	const currentDirectory = host.getCurrentDirectory();
	const reports: LanguageReports = [];
	const reportKeys = new Set<string>();
	const sourceFiles = getMappedSourceFiles(
		file.services.program,
		file.services.sourceFile,
	);
	for (const sourceFile of sourceFiles) {
		for (const diagnostic of getTypeScriptDiagnostics(
			file.services.program,
			sourceFile.fileName,
			{
				includeConfigurationDiagnostics: !isInferredProject(
					file.services.project,
				),
			},
		)) {
			const mappedDiagnostic = mapDiagnosticToAuthoredSource(
				diagnostic,
				sourceFiles,
				file.about,
			);
			if (!mappedDiagnostic) {
				continue;
			}
			const report = convertTypeScriptDiagnosticToLanguageReport(
				mappedDiagnostic,
				currentDirectory,
			);
			const key = JSON.stringify([
				mappedDiagnostic.category,
				mappedDiagnostic.code,
				mappedDiagnostic.text,
				mappedDiagnostic.messageChain,
				mappedDiagnostic.relatedInformation,
				report.range,
			]);
			if (!reportKeys.has(key)) {
				reportKeys.add(key);
				reports.push(report);
			}
		}
	}
	return "__contentMapperLanguageReports" in file
		? [
				...reports,
				...(file as ContentMappedLanguageFileDefinition)
					.__contentMapperLanguageReports,
			]
		: reports;
}

function mapDiagnosticToAuthoredSource(
	diagnostic: Diagnostic,
	sourceFiles: AST.SourceFile[],
	about: FileAboutData,
): Diagnostic | undefined {
	const relatedInformation = diagnostic.relatedInformation?.flatMap(
		(related) => {
			const mapped = mapDiagnosticToAuthoredSource(related, sourceFiles, about);
			return mapped ? [mapped] : [];
		},
	);
	const sourceFile = sourceFiles.find(
		(candidate) => candidate.fileName === diagnostic.fileName,
	);
	if (!sourceFile?.spanMap) {
		return {
			...diagnostic,
			...(relatedInformation && { relatedInformation }),
		};
	}
	// TypeScript already reports a content-mapped file's diagnostics in
	// authored coordinates, with positions and context lines taken from the
	// authored text, whenever its span map covers them. Diagnostics inside
	// synthesized code that maps to nothing keep their virtual coordinates
	// instead, and nothing in the response says which is which.
	if (!isInAuthoredCoordinates(diagnostic, about.sourceText)) {
		return undefined;
	}
	return {
		...diagnostic,
		fileName: toRootedFilePath(about.filePathAbsolute, undefined),
		...(relatedInformation && { relatedInformation }),
	};
}

/**
 * Whether a content-mapped file's diagnostic is positioned in the authored
 * text: its positions agree with the authored text's line map, and the
 * context lines TypeScript attached are the authored text's lines. A
 * diagnostic left in virtual coordinates fails at least one of those, because
 * the virtual file's lines differ from the authored file's.
 */
function isInAuthoredCoordinates(
	diagnostic: Diagnostic,
	sourceText: string,
): boolean {
	const { end, endPosition, pos, sourceLines, startPosition } = diagnostic;
	if (
		!startPosition ||
		!endPosition ||
		!sourceLines ||
		end > sourceText.length
	) {
		return false;
	}
	const source = { text: sourceText };
	const start = getColumnAndLineOfPosition(source, pos);
	const finish = getColumnAndLineOfPosition(source, end);
	if (
		start.line !== startPosition.line ||
		start.column !== startPosition.character ||
		finish.line !== endPosition.line ||
		finish.column !== endPosition.character
	) {
		return false;
	}
	const lines = sourceText.split("\n");
	return sourceLines.every(
		({ line, text }) =>
			text.replace(/\r?\n$/, "") === lines[line]?.replace(/\r$/, ""),
	);
}
