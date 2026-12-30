import type {
	FileReport,
	FormattingResults,
	LanguageReport,
	LintResultsMaybeWithChanges,
	RunMode,
} from "@flint.fyi/core";

export interface Presenter {
	header: string[];
	renderFile(context: PresenterFileContext): RenderGenerator;
	summarize(context: PresenterSummarizeContext): RenderGenerator;
}

export interface PresenterAbout {
	name: string;
}

export interface PresenterFactory {
	about: PresenterAbout;
	initialize(context: PresenterInitializeContext): Presenter;
}

export interface PresenterFileContext {
	file: PresenterVirtualFile;
	reports: readonly FileReport[];
}

export interface PresenterInitializeContext {
	configFileName: string;
	ignoreCache: boolean;
	runMode: RunMode;
}

export interface PresenterLanguageReportsFile {
	file: PresenterVirtualFile;
	languageReports: LanguageReport[];
}

export interface PresenterSummarizeContext {
	duration: number;
	formattingResults: FormattingResults | undefined;
	languageReportFiles: PresenterLanguageReportsFile[];
	lintResults: LintResultsMaybeWithChanges;
}

// TODO: Eventually, the file system should be abstracted
// https://github.com/flint-fyi/flint/issues/73
export interface PresenterVirtualFile {
	filePath: string;
	text: string;
}

export type RenderGenerator =
	AsyncGenerator<string, void, void> | Generator<string, void, void>;
