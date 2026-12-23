import ts, { type Node } from "typescript";
import { describe, expect, it } from "vitest";

import { groupFileVisitors, type FileVisitors } from "@flint.fyi/core";

import {
	createNodeVisitorsForFile,
	type NodeVisitorsForFile,
} from "./createNodeVisitorsForFile.ts";
import type { TypeScriptNodeVisitors } from "./nodes.ts";

function createGroupedNodeVisitors(
	fileVisitors: readonly FileVisitors<TypeScriptNodeVisitors>[],
): NodeVisitorsForFile | undefined {
	return createNodeVisitorsForFile(groupFileVisitors(fileVisitors));
}

function createSourceFile(): ts.SourceFile {
	return ts.createSourceFile(
		"file.ts",
		"const value = 1;",
		ts.ScriptTarget.Latest,
	);
}

describe(createNodeVisitorsForFile, () => {
	it("returns undefined when no visitors are provided", () => {
		expect(createGroupedNodeVisitors([{}])).toBeUndefined();
	});

	it("runs visitors before their children when only enter visitors are provided", () => {
		const visited: string[] = [];
		const visitors = createGroupedNodeVisitors([
			{
				Identifier: (node: Node) =>
					visited.push(`enter ${ts.SyntaxKind[node.kind]}`),
				SourceFile: (node: Node) =>
					visited.push(`enter ${ts.SyntaxKind[node.kind]}`),
			},
		]);

		visitors?.visit(createSourceFile());

		expect(visited).toEqual(["enter SourceFile", "enter Identifier"]);
	});

	it("runs visitors after their children when only exit visitors are provided", () => {
		const visited: string[] = [];
		const visitors = createGroupedNodeVisitors([
			{
				"Identifier:exit": (node: Node) =>
					visited.push(`exit ${ts.SyntaxKind[node.kind]}`),
				"SourceFile:exit": (node: Node) =>
					visited.push(`exit ${ts.SyntaxKind[node.kind]}`),
			},
		]);

		visitors?.visit(createSourceFile());

		expect(visited).toEqual(["exit Identifier", "exit SourceFile"]);
	});

	it("runs visitors around their children when enter and exit visitors are provided", () => {
		const visited: string[] = [];
		const visitors = createGroupedNodeVisitors([
			{
				Identifier: (node: Node) =>
					visited.push(`enter ${ts.SyntaxKind[node.kind]}`),
				"Identifier:exit": (node: Node) =>
					visited.push(`exit ${ts.SyntaxKind[node.kind]}`),
				SourceFile: (node: Node) =>
					visited.push(`enter ${ts.SyntaxKind[node.kind]}`),
				"SourceFile:exit": (node: Node) =>
					visited.push(`exit ${ts.SyntaxKind[node.kind]}`),
			},
		]);

		visitors?.visit(createSourceFile());

		expect(visited).toEqual([
			"enter SourceFile",
			"enter Identifier",
			"exit Identifier",
			"exit SourceFile",
		]);
	});
});
