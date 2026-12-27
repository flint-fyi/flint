export interface PlaygroundAstNode {
	end: number;
	kind: string;
	properties: Record<string, PlaygroundAstNode | PlaygroundAstNode[]>;
	start: number;
	text?: string;
}

/**
 * Which presets and rules the playground lints with, for each of its plugins.
 */
export type PlaygroundConfig = Record<
	PlaygroundPluginId,
	PlaygroundPluginConfig
>;

/**
 * A piece of a file's text to replace.
 */
export interface PlaygroundChange extends PlaygroundRange {
	text: string;
}

export interface PlaygroundFile {
	code: string;
	name: string;
}

export interface PlaygroundFileResult {
	ast?: PlaygroundAstNode;

	/**
	 * The file's code after applying every fix that doesn't overlap another, if any report has a fix.
	 */
	fixedCode?: string;
	reports: PlaygroundReport[];
}

export type PlaygroundParser = "css" | "json" | "typescript" | "yaml";

/**
 * A plugin's presets and rules, as listed in the playground's config view.
 */
export interface PlaygroundPlugin {
	id: PlaygroundPluginId;
	name: string;
	presets: string[];
	rules: PlaygroundRule[];
}

export interface PlaygroundPluginConfig {
	presets: string[];

	/**
	 * Rules with their own settings, which take priority over presets.
	 */
	rules: Record<string, PlaygroundRuleSetting>;
}

export type PlaygroundPluginId =
	"browser" | "css" | "json" | "jsx" | "node" | "package-json" | "ts" | "yaml";

export interface PlaygroundRange {
	begin: number;
	end: number;
}

/**
 * Sent when the worker has loaded everything it needs, just before it starts linting.
 */
export interface PlaygroundReady {
	kind: "ready";
}

export interface PlaygroundReport {
	begin: number;
	column: number;
	end: number;
	fix?: PlaygroundChange[];
	id: string;
	line: number;
	message: string;
	source: PlaygroundReportSource;
	suggestions?: PlaygroundSuggestion[];
	url?: string;
}

export type PlaygroundReportSource = "flint" | "language";

export interface PlaygroundRequest {
	config: PlaygroundConfig;
	files: PlaygroundFile[];
	id: number;
}

export type PlaygroundResponse =
	PlaygroundResponseFailure | PlaygroundResponseSuccess;

export interface PlaygroundResponseFailure {
	error: string;
	id: number;
	kind: "failure";
}

export interface PlaygroundResponseSuccess {
	files: Record<string, PlaygroundFileResult>;
	id: number;
	kind: "success";
}

export interface PlaygroundRule {
	description: string;
	id: string;
	options?: PlaygroundRuleOption[];
	presets: string[];
}

/**
 * One of a rule's options, described so the config view can show a control for it.
 */
export interface PlaygroundRuleOption {
	/**
	 * The values to choose between, for a `"choice"` option.
	 */
	choices?: (boolean | string)[];
	default?: unknown;
	description?: string;

	/**
	 * Which control edits the option.
	 * `"json"` is for values the other controls can't edit, such as objects.
	 */
	kind: "boolean" | "choice" | "json" | "number" | "strings";
	name: string;
}

export type PlaygroundRuleOptions = Record<string, unknown>;

/**
 * Whether a rule is on, or the options it's on with.
 */
export type PlaygroundRuleSetting = boolean | PlaygroundRuleOptions;

/**
 * A change to a report's file that might not be safe, so it's only made when asked for.
 */
export interface PlaygroundSuggestion {
	changes: PlaygroundChange[];
	id: string;
}

export type PlaygroundWorkerMessage = PlaygroundReady | PlaygroundResponse;
