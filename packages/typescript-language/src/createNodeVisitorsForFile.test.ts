import { SyntaxKind } from "typescript-native/ast";
import { describe, expect, it } from "vitest";

import { groupFileVisitors, type FileVisitors } from "@flint.fyi/core";

import {
	createNodeVisitorsForFile,
	type NodeVisitorsForFile,
} from "./createNodeVisitorsForFile.ts";
import type { TypeScriptNodeVisitors } from "./nodes.ts";
import { createNativeSourceFile } from "./test/createNativeSourceFile.testUtils.ts";

function collectVisitedKinds(sourceText: string, extension?: string): string[] {
	const visited: string[] = [];
	const visit = (node: { kind: SyntaxKind }): void => {
		visited.push(SyntaxKind[node.kind]);
	};
	createGroupedNodeVisitors([
		{
			AsExpression: visit,
			ExportKeyword: visit,
			Identifier: visit,
			NumberKeyword: visit,
		},
	])?.visit(createNativeSourceFile(sourceText, extension));
	return visited;
}

function createGroupedNodeVisitors(
	fileVisitors: readonly FileVisitors<TypeScriptNodeVisitors>[],
): NodeVisitorsForFile | undefined {
	return createNodeVisitorsForFile(groupFileVisitors(fileVisitors));
}

describe(createNodeVisitorsForFile, () => {
	it("returns undefined when no visitors are provided", () => {
		expect(createGroupedNodeVisitors([{}])).toBeUndefined();
	});

	it("skips nodes reparsed from JSDoc when the file is JavaScript", () => {
		expect(
			collectVisitedKinds(
				"/** @typedef {number} Count */\nconst count = /** @type {number} */ (value);",
				".js",
			),
		).toEqual(["Identifier", "Identifier"]);
	});

	it("skips modifiers TypeScript synthesizes for nested namespaces when the file is TypeScript", () => {
		expect(collectVisitedKinds("namespace Outer.Inner {}\nexport {};")).toEqual(
			["Identifier", "Identifier"],
		);
	});

	it("visits authored modifiers and type annotations when the file is TypeScript", () => {
		expect(
			collectVisitedKinds("export const count: number = value as number;"),
		).toEqual([
			"ExportKeyword",
			"Identifier",
			"NumberKeyword",
			"AsExpression",
			"Identifier",
			"NumberKeyword",
		]);
	});

	it("runs visitors before their children when only enter visitors are provided", () => {
		const visited: string[] = [];
		const visitors = createGroupedNodeVisitors([
			{
				Identifier: (node) => visited.push(`enter ${SyntaxKind[node.kind]}`),
				SourceFile: (node) => visited.push(`enter ${SyntaxKind[node.kind]}`),
			},
		]);

		visitors?.visit(createNativeSourceFile("const value = 1;"));

		expect(visited).toEqual(["enter SourceFile", "enter Identifier"]);
	});

	it("runs visitors after their children when only exit visitors are provided", () => {
		const visited: string[] = [];
		const visitors = createGroupedNodeVisitors([
			{
				"Identifier:exit": (node) =>
					visited.push(`exit ${SyntaxKind[node.kind]}`),
				"SourceFile:exit": (node) =>
					visited.push(`exit ${SyntaxKind[node.kind]}`),
			},
		]);

		visitors?.visit(createNativeSourceFile("const value = 1;"));

		expect(visited).toEqual(["exit Identifier", "exit SourceFile"]);
	});

	it("runs visitors around their children when enter and exit visitors are provided", () => {
		const visited: string[] = [];
		const visitors = createGroupedNodeVisitors([
			{
				Identifier: (node) => visited.push(`enter ${SyntaxKind[node.kind]}`),
				"Identifier:exit": (node) =>
					visited.push(`exit ${SyntaxKind[node.kind]}`),
				SourceFile: (node) => visited.push(`enter ${SyntaxKind[node.kind]}`),
				"SourceFile:exit": (node) =>
					visited.push(`exit ${SyntaxKind[node.kind]}`),
			},
		]);

		visitors?.visit(createNativeSourceFile("const value = 1;"));

		expect(visited).toEqual([
			"enter SourceFile",
			"enter Identifier",
			"exit Identifier",
			"exit SourceFile",
		]);
	});
});
