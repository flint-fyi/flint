import type { GroupedFileVisitors } from "../languages/groupFileVisitors.ts";
import type { CommentDirective } from "./directives.ts";
import type { LinterHost } from "./host.ts";
import type { CharacterReportRange } from "./ranges.ts";
import type { FileReport } from "./reports.ts";
import type { Rule, RuleAbout, RuleDefinition } from "./rules.ts";
import type { AnyOptionalSchema } from "./shapes.ts";

export type LanguageCreateRule<AstNodesByName, FileServices extends object> = <
	const About extends RuleAbout,
	const MessageId extends string,
	OptionsSchema extends AnyOptionalSchema | undefined = undefined,
>(
	definition: RuleDefinition<
		About,
		AstNodesByName,
		FileServices,
		MessageId,
		OptionsSchema
	>,
) => Rule<About, MessageId, OptionsSchema>;

/**
 * Description of a file's representation in the file system.
 */
export interface FileAboutData {
	filePath: string;
	filePathAbsolute: string;
	sourceText: string;
}

/**
 * One rule's visitors for a file, already bound to the services they'll be given.
 */
export type FileVisitors<AstNodesByName> = {
	[Kind in keyof AstNodesByName]?: (node: AstNodesByName[Kind]) => void;
};

/**
 * A language, as used by the linter and its rules.
 */
export interface Language<
	AstNodesByName,
	FileServices extends object,
> extends LanguageBase {
	createRule: LanguageCreateRule<AstNodesByName, FileServices>;

	/**
	 * Creates a view of this language for rules that use services only some of its files provide.
	 * Rules created by the view run on this language's files.
	 */
	extendServices<Extra extends object>(): Language<
		AstNodesByName,
		FileServices & Partial<Extra>
	>;
}

export interface LanguageAbout {
	name: string;
}

/**
 * A language's members that don't depend on its AST nodes or file services.
 * Members that operate on one file are on that file, as {@link LanguageFileMembers}.
 */
export interface LanguageBase extends Pick<
	LanguageDefinition<unknown, object>,
	"about" | "getCacheKey" | "orderFilePaths"
> {
	createFileFactory(host: LinterHost): LanguageFileFactory;
}

export interface LanguageReport {
	code?: string;
	kind: LanguageReportKind;

	range?: CharacterReportRange;
	source?: string;
	text: string;
}

/**
 * Whether a language report comes from parsing the source text (`"syntax"`)
 * or from later analysis such as type checking (`"semantic"`).
 * TypeScript reports some grammar errors from its checker rather than its parser,
 * such as `const a;` (TS1155) or a top-level `return` (TS1108), so those are `"semantic"`.
 */
export type LanguageReportKind = "semantic" | "syntax";

export type LanguageReports = LanguageReport[];

/**
 * The definition of a language, as provided to language creators internally.
 */
export interface LanguageDefinition<
	AstNodesByName,
	FileServices extends object,
> {
	about: LanguageAbout;
	createFileFactory(
		host: LinterHost,
	): LanguageFileFactoryDefinition<AstNodesByName, FileServices>;

	/**
	 * Optionally identifies what this language's results depend on besides
	 * files and Flint's own version, such as an alternate compiler.
	 * Results cached under a different key are not reused.
	 */
	getCacheKey?: () => string | undefined;
	orderFilePaths?: (filePaths: readonly string[], host: LinterHost) => string[];
}

export interface LanguageFileCacheImpacts {
	dependencies: string[];
	isGlobalDependency: boolean;
}

/**
 * Creates prepared information around files to be linted.
 */
export interface LanguageFileFactory extends Partial<Disposable> {
	createFile(data: FileAboutData): LanguageFile;

	/**
	 * Optionally prepares every file that will be linted, in one batch, before
	 * any `createFile` call.
	 * @remarks
	 * Languages backed by a whole-program model (such as TypeScript) can open all
	 * files in a single pass here, so that per-file `createFile` work becomes
	 * cheap lookups against a stable program instead of re-building it once per
	 * file (which is quadratic in the number of files).
	 */
	prepareFiles?(filePathsAbsolute: readonly string[]): void;
}

/**
 * Prepared information about a file to be linted.
 * Its services are only available to its language and that language's rules.
 */
export interface LanguageFile
	extends Disposable, LanguageFileBase, LanguageFileMembers {}

/**
 * A file's members for linting it, bound by the language that created the file.
 */
export interface LanguageFileMembers {
	getFileCacheImpacts?: (host: LinterHost) => LanguageFileCacheImpacts;
	getLanguageReports?: (host: LinterHost) => LanguageReports;

	/**
	 * Runs the visitors that rules have added for this file, then clears them.
	 */
	runFileVisitors: () => void;
}

/**
 * A file's members for linting it, as provided by its language's file factory.
 */
export interface LanguageFileMembersDefinition<
	AstNodesByName,
	FileServices extends object,
> extends Omit<LanguageFileMembers, "runFileVisitors"> {
	/**
	 * @param visitors Every rule's visitors for the file, grouped by node name.
	 * @param withServices Runs a callback with some of the file's services replaced for every visitor.
	 * Languages that split one file into several source files use it to visit each with its own services.
	 */
	runFileVisitors: (
		visitors: GroupedFileVisitors<AstNodesByName>,
		withServices: RunWithServices<FileServices>,
	) => void;
}

export type RunWithServices<FileServices extends object> = (
	overrides: Partial<FileServices>,
	run: () => void,
) => void;

/**
 * Common information about a file to be linted.
 */
export interface LanguageFileBase {
	about: FileAboutData;

	/**
	 * Maps a range from the language's analysis text to the original source text.
	 * @param range The range produced by a rule.
	 * @param kind `report` maps a diagnostic highlight and may use a language-specific fallback.
	 * `change` maps an autofix or suggestion replacement and must preserve the edit's meaning;
	 * the replacement text is applied unchanged to the mapped range.
	 * @returns The source range, or `null` to discard the diagnostic or individual edit.
	 */
	adjustReportRange?: (
		range: CharacterReportRange,
		kind: "change" | "report",
	) => CharacterReportRange | null;
	directives?: CommentDirective[];
	reports?: FileReport[];
}

/**
 * Internal definition of prepared information about a file to be linted.
 */
export interface LanguageFileDefinition<
	AstNodesByName,
	FileServices extends object,
>
	extends
		LanguageFileBase,
		LanguageFileMembersDefinition<AstNodesByName, FileServices>,
		Partial<Disposable> {
	services: FileServices;
}

/**
 * Internal definition of how to create prepared information about files to be linted.
 * @remarks
 * This is the same as {@link LanguageFileFactoryDefinition}, but the created files
 * are {@link LanguageFileDefinition}s (which do not have to be disposable), rather
 * than {@link LanguageFile}s (which are always disposable).
 */
export interface LanguageFileFactoryDefinition<
	AstNodesByName,
	FileServices extends object,
> extends Partial<Disposable> {
	createFile(
		data: FileAboutData,
	): LanguageFileDefinition<AstNodesByName, FileServices>;
	prepareFiles?(filePathsAbsolute: readonly string[]): void;
}
