import { SyntaxKind } from "typescript-native/ast";
import { describe, expect, it } from "vitest";

import { createNodeVisitorsForFile } from "./createNodeVisitorsForFile.ts";
import { createNativeSourceFile } from "./test/createNativeSourceFile.testUtils.ts";
import type { TypeScriptFileServices } from "./types/services.ts";

function collectVisitedKinds(sourceText: string, extension?: string): string[] {
	const visited: string[] = [];
	const visit = (node: { kind: SyntaxKind }): void => {
		visited.push(SyntaxKind[node.kind]);
	};
	createNodeVisitorsForFile([
		{
			services: {} as TypeScriptFileServices,
			visitors: {
				AsExpression: visit,
				ExportKeyword: visit,
				Identifier: visit,
				NumberKeyword: visit,
			},
		},
	])?.visit(createNativeSourceFile(sourceText, extension));
	return visited;
}

describe(createNodeVisitorsForFile, () => {
	it("returns undefined when no visitors are provided", () => {
		expect(
			createNodeVisitorsForFile([
				{ services: {} as TypeScriptFileServices, visitors: {} },
			]),
		).toBeUndefined();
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
});
