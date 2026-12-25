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

export interface PlaygroundFile {
	code: string;
	name: string;
}

export interface PlaygroundFileResult {
	ast?: PlaygroundAstNode;
	reports: PlaygroundReport[];
}

export type PlaygroundParser = "json" | "typescript";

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
	 * Rules turned on or off individually, which takes priority over presets.
	 */
	rules: Record<string, boolean>;
}

export type PlaygroundPluginId = "json" | "jsx" | "ts";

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
	id: string;
	line: number;
	message: string;
	source: PlaygroundReportSource;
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
	presets: string[];
}

export type PlaygroundWorkerMessage = PlaygroundReady | PlaygroundResponse;
