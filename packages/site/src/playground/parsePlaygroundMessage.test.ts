import { describe, expect, it } from "vitest";

import { parsePlaygroundMessage } from "./parsePlaygroundMessage.ts";
import type { PlaygroundReport, PlaygroundWorkerMessage } from "./types.ts";

const report: PlaygroundReport = {
	begin: 0,
	column: 0,
	end: 9,
	id: "ts/debuggerStatements",
	line: 0,
	message: "Debugger statements should not be used in production code.",
	source: "flint",
	url: "https://flint.fyi/rules/ts/debuggerstatements/",
};

function createAstNode(properties: object): object {
	return { end: 0, kind: "", properties, start: 0 };
}

function createAstSuccess(ast: object): string {
	return JSON.stringify({
		files: { "index.ts": { ast, reports: [] } },
		id: 1,
		kind: "success",
	});
}

function createSuccess(reports: PlaygroundReport[]): PlaygroundWorkerMessage {
	const identifier = { end: 1, kind: "Identifier", properties: {}, start: 0 };

	return {
		files: {
			"index.ts": {
				ast: {
					end: 9,
					kind: "SourceFile",
					properties: {
						endOfFileToken: { ...identifier, text: "" },
						statements: [identifier],
					},
					start: 0,
				},
				reports,
			},
		},
		id: 1,
		kind: "success",
	};
}

describe(parsePlaygroundMessage, () => {
	it.each<PlaygroundWorkerMessage>([
		{ kind: "ready" },
		{ error: "Oh no!", id: 1, kind: "failure" },
		createSuccess([report]),
	])("returns valid message %#", (message) => {
		expect(parsePlaygroundMessage(JSON.stringify(message))).toEqual(message);
	});

	it.each([
		["a javascript: URL", { url: "javascript:alert(1)" }],
		["an http: URL", { url: "http://flint.fyi" }],
		["a range outside the file", { begin: -1 }],
		["a range that ends before it begins", { begin: 10 }],
	])("rejects a report with %s", (_, properties) => {
		expect(
			parsePlaygroundMessage(
				JSON.stringify(createSuccess([{ ...report, ...properties }])),
			),
		).toBeUndefined();
	});

	it("accepts the AST of a long expression", () => {
		let ast = createAstNode({});
		for (let depth = 1; depth < 2000; depth += 1) {
			ast = createAstNode({ child: ast });
		}

		expect(parsePlaygroundMessage(createAstSuccess(ast))).toBeDefined();
	});

	it("rejects an AST with an invalid nested node", () => {
		const ast = createAstNode({ child: [{}] });

		expect(parsePlaygroundMessage(createAstSuccess(ast))).toBeUndefined();
	});

	it("rejects invalid JSON", () => {
		expect(parsePlaygroundMessage("{")).toBeUndefined();
	});
});
