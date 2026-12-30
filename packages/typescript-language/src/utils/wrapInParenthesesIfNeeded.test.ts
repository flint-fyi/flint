import ts from "typescript";
import { describe, expect, it } from "vitest";

import type * as AST from "../types/ast.ts";
import {
	Precedence,
	wrapInParenthesesIfNeeded,
} from "./wrapInParenthesesIfNeeded.ts";

function wrap(code: string, minimum: Precedence): string {
	const sourceFile = ts.createSourceFile(
		"file.ts",
		code,
		ts.ScriptTarget.Latest,
		true,
	) as unknown as AST.SourceFile;
	const statement = sourceFile.statements[0] as ts.ExpressionStatement;

	return wrapInParenthesesIfNeeded(statement.expression, minimum, sourceFile);
}

describe(wrapInParenthesesIfNeeded, () => {
	it.each([
		["a, b", "(a, b)"],
		["a = b", "(a = b)"],
		["a ??= b", "(a ??= b)"],
		["() => a", "(() => a)"],
		["a ? b : c", "(a ? b : c)"],
		["a || b", "(a || b)"],
		["a ?? b", "(a ?? b)"],
		["a && b", "a && b"],
		["a | b", "a | b"],
		["a === b", "a === b"],
		["a as b", "a as b"],
		["!a", "!a"],
		["a()", "a()"],
	])("as an operand of `&&`, `%s` becomes `%s`", (code, expected) => {
		expect(wrap(code, Precedence.LogicalAnd)).toBe(expected);
	});

	it.each([
		["a + b", "(a + b)"],
		["a as b", "(a as b)"],
		["<b>a", "(<b>a)"],
		["await a", "(await a)"],
		["typeof a", "(typeof a)"],
		["a++", "(a++)"],
		["new A", "(new A)"],
		["new A()", "new A()"],
		["a()", "a()"],
		["a.b", "a.b"],
		["a?.b", "a?.b"],
		["a[b]", "a[b]"],
		["a!", "a!"],
		["a`b`", "a`b`"],
		["/a/", "/a/"],
		["(a + b)", "(a + b)"],
	])("as an object of member access, `%s` becomes `%s`", (code, expected) => {
		expect(wrap(code, Precedence.Member)).toBe(expected);
	});
});
