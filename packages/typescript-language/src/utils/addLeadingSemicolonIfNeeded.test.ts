import ts from "typescript";
import { describe, expect, it } from "vitest";

import type * as AST from "../types/ast.ts";
import { addLeadingSemicolonIfNeeded } from "./addLeadingSemicolonIfNeeded.ts";

function getLastStatement(code: string): {
	sourceFile: AST.SourceFile;
	statement: AST.Statement;
} {
	const sourceFile = ts.createSourceFile(
		"file.ts",
		code,
		ts.ScriptTarget.Latest,
		true,
	) as unknown as AST.SourceFile;

	const statement = sourceFile.statements.at(-1);
	if (!statement) {
		throw new Error("Expected code to contain a statement.");
	}

	return { sourceFile, statement };
}

describe(addLeadingSemicolonIfNeeded, () => {
	it.each([
		["const a = 3", ";[0]"],
		["const a = 3;", "[0]"],
		["const c = opt ?? 1", ";[0]"],
		["const C = class {}", ";[0]"],
		["if (x) a = b", ";[0]"],
		["for (;;) a()", ";[0]"],
		["throw error", ";[0]"],
		["export default value", ";[0]"],
		["if (x) {}", "[0]"],
		["do a(); while (x)", "[0]"],
		["type T = 2", "[0]"],
		["import x from 'x'", "[0]"],
		["declare function f(): void", "[0]"],
		["declare module 'm'", "[0]"],
		["function f() {}", "[0]"],
		["namespace N {}", "[0]"],
	])("after `%s`, returns `%s`", (previous, expected) => {
		const { sourceFile, statement } = getLastStatement(`${previous}\nnext()`);

		expect(addLeadingSemicolonIfNeeded(statement, "[0]", sourceFile)).toBe(
			expected,
		);
	});

	it.each([
		["(3)", true],
		["+ 4", true],
		["- 4", true],
		["/ regex /", true],
		["`b`", true],
		["`b${c}`", true],
		["<T>c", true],
		["/** blah */[0]", true],
		["// comment\n(3)", true],
		["next()", false],
		["{}", false],
		["", false],
	])("for text `%s`, adds a semicolon: %s", (text, expected) => {
		const { sourceFile, statement } = getLastStatement("const a = b\nnext()");

		expect(addLeadingSemicolonIfNeeded(statement, text, sourceFile)).toBe(
			expected ? `;${text}` : text,
		);
	});

	it("doesn't change text for a node that doesn't start its statement", () => {
		const { sourceFile, statement } = getLastStatement(
			"const a = b\nnext(value)",
		);
		const argument = (
			(statement as AST.ExpressionStatement).expression as AST.CallExpression
		).arguments[0] as AST.Identifier;

		expect(addLeadingSemicolonIfNeeded(argument, "[0]", sourceFile)).toBe(
			"[0]",
		);
	});

	it("adds a semicolon for a node that starts its statement", () => {
		const { sourceFile, statement } = getLastStatement(
			"const a = b\nnext.value()",
		);
		const callee = (
			(statement as AST.ExpressionStatement).expression as AST.CallExpression
		).expression;

		expect(addLeadingSemicolonIfNeeded(callee, "[0]", sourceFile)).toBe(";[0]");
	});
});
