import ts from "typescript";
import { describe, expect, it } from "vitest";

import { createReportSnapshot } from "@flint.fyi/rule-tester";

import type * as AST from "../types/ast.ts";
import {
	extractDirectivesFromTypeScriptFile,
	parseDirectivesFromTypeScriptFile,
} from "./parseDirectivesFromTypeScriptFile.ts";

describe(parseDirectivesFromTypeScriptFile, () => {
	it("returns empty arrays when there are no directives", () => {
		const sourceFile = ts.createSourceFile(
			"test.ts",
			"// unrelated",
			ts.ScriptTarget.ESNext,
			true,
		) as AST.SourceFile;

		const actual = parseDirectivesFromTypeScriptFile(sourceFile);

		expect(actual).toEqual({
			directives: [],
			reports: [],
		});
	});

	it("returns parsed directives when there are comment directives", () => {
		const sourceFile = createSourceFile(
			[
				"// flint-disable-file a",
				"// flint-disable-next-line b",
				"// flint-invalid",
			].join("\n"),
		);

		const actual = parseDirectivesFromTypeScriptFile(sourceFile);

		expect(actual.directives).toMatchObject([
			{
				range: { begin: { raw: 0 }, end: { raw: 23 } },
				selections: ["a"],
				type: "disable-file",
			},
			{
				range: { begin: { raw: 24 }, end: { raw: 52 } },
				selections: ["b"],
				type: "disable-next-line",
			},
		]);
		expect(createReportSnapshot(sourceFile.text, actual.reports))
			.toMatchInlineSnapshot(`
			// flint-disable-file a
			// flint-disable-next-line b
			// flint-invalid
			~~~~~~~~~~~~~~~~
			Unknown comment directive type: "invalid".
		`);
	});

	it("reports commentDirectiveNoSelection when a directive has no selections", () => {
		const sourceFile = createSourceFile(
			"// flint-disable-next-line\nconst x = 1;",
		);

		const actual = parseDirectivesFromTypeScriptFile(sourceFile);

		expect(createReportSnapshot(sourceFile.text, actual.reports))
			.toMatchInlineSnapshot(`
			// flint-disable-next-line
			~~~~~~~~~~~~~~~~~~~~~~~~~~
			Comment directive "disable-next-line" needs to select rule(s).
			const x = 1;
		`);
	});

	it("reports commentDirectiveFileAfterContent when disable-file is after statements", () => {
		const sourceFile = createSourceFile(
			"const x = 1;\n// flint-disable-file ts/noExplicitAny",
		);

		const actual = parseDirectivesFromTypeScriptFile(sourceFile);

		expect(createReportSnapshot(sourceFile.text, actual.reports))
			.toMatchInlineSnapshot(`
			const x = 1;
			// flint-disable-file ts/noExplicitAny
			~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~
			A "flint-disable-file" comment directive must come before any non-comment contents.
		`);
	});

	it("reports commentDirectiveAlreadyDisabled when a rule is disabled redundantly", () => {
		const sourceFile = createSourceFile(
			[
				"// flint-disable-file ts/noExplicitAny",
				"// flint-disable-next-line ts/noExplicitAny",
				"const x = 1;",
			].join("\n"),
		);

		const actual = parseDirectivesFromTypeScriptFile(sourceFile);

		expect(createReportSnapshot(sourceFile.text, actual.reports))
			.toMatchInlineSnapshot(`
			// flint-disable-file ts/noExplicitAny
			// flint-disable-next-line ts/noExplicitAny
			~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~
			The selection "ts/noExplicitAny" is already disabled by a previous flint-disable-file comment directive.
			const x = 1;
		`);
	});

	it("reports commentDirectiveNotPreviouslyDisabled when disable-lines-end has no matching begin", () => {
		const sourceFile = createSourceFile(
			"// flint-disable-lines-end ts/noExplicitAny\nconst x = 1;",
		);

		const actual = parseDirectivesFromTypeScriptFile(sourceFile);

		expect(createReportSnapshot(sourceFile.text, actual.reports))
			.toMatchInlineSnapshot(`
			// flint-disable-lines-end ts/noExplicitAny
			~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~
			The selection "ts/noExplicitAny" was not disabled in a previous comment directive.
			const x = 1;
		`);
	});
});

function createSourceFile(content: string) {
	return ts.createSourceFile(
		"test.ts",
		content,
		ts.ScriptTarget.ESNext,
		true,
	) as AST.SourceFile;
}

describe(extractDirectivesFromTypeScriptFile, () => {
	it("leaves range on the directive line when no comments intervene", () => {
		const sourceFile = createSourceFile(
			["// flint-disable-next-line a", "const x = 1;"].join("\n"),
		);

		const directives = extractDirectivesFromTypeScriptFile(sourceFile);

		expect(directives[0]?.range.end.line).toBe(0);
	});

	it("extends range over single-line comments before the code line", () => {
		const sourceFile = createSourceFile(
			[
				"// flint-disable-next-line a",
				"// explanation comment",
				"const x = 1;",
			].join("\n"),
		);

		const directives = extractDirectivesFromTypeScriptFile(sourceFile);

		expect(directives[0]?.range.end.line).toBe(1);
	});

	it("extends range over single-line block comments before the code line", () => {
		const sourceFile = createSourceFile(
			[
				"// flint-disable-next-line a",
				"/* block comment */",
				"const x = 1;",
			].join("\n"),
		);

		const directives = extractDirectivesFromTypeScriptFile(sourceFile);

		expect(directives[0]?.range.end.line).toBe(1);
	});

	it("extends range over multi-line block comments before the code line", () => {
		const sourceFile = createSourceFile(
			[
				"// flint-disable-next-line a",
				"/* block comment",
				"   still comment */",
				"const x = 1;",
			].join("\n"),
		);

		const directives = extractDirectivesFromTypeScriptFile(sourceFile);

		expect(directives[0]?.range.end.line).toBe(2);
	});

	it("does not extend range when an empty line is encountered", () => {
		const sourceFile = createSourceFile(
			["// flint-disable-next-line a", "", "const x = 1;"].join("\n"),
		);

		const directives = extractDirectivesFromTypeScriptFile(sourceFile);

		expect(directives[0]?.range.end.line).toBe(0);
	});

	it("does not extend range when the directive is at end of file", () => {
		const sourceFile = createSourceFile("// flint-disable-next-line a");

		const directives = extractDirectivesFromTypeScriptFile(sourceFile);

		expect(directives[0]?.range.end.line).toBe(0);
	});

	it("treats a line with a block comment followed by code as a code line", () => {
		const sourceFile = createSourceFile(
			["// flint-disable-next-line a", "/* reason */ const x = 1;"].join("\n"),
		);

		const directives = extractDirectivesFromTypeScriptFile(sourceFile);

		expect(directives[0]?.range.end.line).toBe(0);
	});

	it("treats a line with multiple block comments followed by code as a code line", () => {
		const sourceFile = createSourceFile(
			["// flint-disable-next-line a", "/* a */ /* b */ const x = 1;"].join(
				"\n",
			),
		);

		const directives = extractDirectivesFromTypeScriptFile(sourceFile);

		expect(directives[0]?.range.end.line).toBe(0);
	});

	it("extends range over comment lines before block comment + code line", () => {
		const sourceFile = createSourceFile(
			[
				"// flint-disable-next-line a",
				"// explanation",
				"/* reason */ const x = 1;",
			].join("\n"),
		);

		const directives = extractDirectivesFromTypeScriptFile(sourceFile);

		expect(directives[0]?.range.end.line).toBe(1);
	});

	it("targets the closing line of a multi-line block comment when it contains code", () => {
		const sourceFile = createSourceFile(
			["// flint-disable-next-line a", "/* reason", " */ const x = 1;"].join(
				"\n",
			),
		);

		const directives = extractDirectivesFromTypeScriptFile(sourceFile);

		expect(directives[0]?.range.end.line).toBe(1);
	});

	it("extends range over a line where block comment remainder is a line comment", () => {
		const sourceFile = createSourceFile(
			[
				"// flint-disable-next-line a",
				"/* reason */ // note",
				"const x = 1;",
			].join("\n"),
		);

		const directives = extractDirectivesFromTypeScriptFile(sourceFile);

		expect(directives[0]?.range.end.line).toBe(1);
	});

	it("extends range over a multiline block comment closing line followed only by another block comment", () => {
		const sourceFile = createSourceFile(
			[
				"// flint-disable-next-line a",
				"/* reason",
				" */ /* note */",
				"const x = 1;",
			].join("\n"),
		);

		const directives = extractDirectivesFromTypeScriptFile(sourceFile);

		expect(directives[0]?.range.end.line).toBe(2);
	});

	it("extends range over a multiline block comment whose closing line chains into another multiline block comment", () => {
		const sourceFile = createSourceFile(
			[
				"// flint-disable-next-line a",
				"/* reason",
				" */ /* note",
				" still note */",
				"const x = 1;",
			].join("\n"),
		);

		const directives = extractDirectivesFromTypeScriptFile(sourceFile);

		expect(directives[0]?.range.end.line).toBe(3);
	});

	it("does not extend range for non-disable-next-line directives", () => {
		const sourceFile = createSourceFile(
			["// flint-disable-file a", "const x = 1;"].join("\n"),
		);

		const directives = extractDirectivesFromTypeScriptFile(sourceFile);

		expect(directives[0]?.range.end.line).toBe(0);
	});
});
