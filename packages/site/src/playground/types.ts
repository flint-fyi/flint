export interface PlaygroundAstNode {
	end: number;
	kind: string;
	properties: Record<string, PlaygroundAstNode | PlaygroundAstNode[]>;
	start: number;
	text?: string;
}

export interface PlaygroundFile {
	code: string;
	name: string;
}

export interface PlaygroundFileResult {
	ast?: PlaygroundAstNode;
	reports: PlaygroundReport[];
}

export type PlaygroundParser = "json" | "typescript";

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
	files: PlaygroundFile[];
	id: number;

	/**
	 * Declaration files of imported npm packages, by path.
	 */
	packageTypes?: Map<string, string>;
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

export type PlaygroundWorkerMessage = PlaygroundReady | PlaygroundResponse;
