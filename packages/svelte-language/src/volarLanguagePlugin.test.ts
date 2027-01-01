import { parse } from "svelte/compiler";
import { describe, expect, it } from "vitest";

import { createReportSnapshot } from "@flint.fyi/rule-tester";

import { errorToLanguageReport } from "./volarLanguagePlugin.ts";

describe("errorToLanguageReport", () => {
	it("uses start.character and end.character for Svelte CompileError", () => {
		const error = {
			end: { character: 20, column: 15, line: 1 },
			message: "parse error",
			start: { character: 10, column: 5, line: 1 },
		};

		expect(errorToLanguageReport(error)).toEqual({
			kind: "syntax",
			range: { begin: 10, end: 20 },
			source: "svelte",
			text: "parse error",
		});
	});

	it("omits range when no position info is available", () => {
		const error = { message: "unknown error" };

		expect(errorToLanguageReport(error).range).toBeUndefined();
	});

	it("reports loc and range from a real Svelte parse error", () => {
		const sourceText = "line1\nline2\n<div";
		let parseError: unknown;
		try {
			parse(sourceText, { loose: false, modern: true });
		} catch (error) {
			parseError = error;
		}
		const result = errorToLanguageReport(parseError);

		expect(result.source).toBe("svelte");
		expect(createReportSnapshot(sourceText, [result])).toMatchInlineSnapshot(`
			line1
			line2
			<div
			    
			    unexpected_eof: Unexpected end of input
			    https://svelte.dev/e/unexpected_eof
		`);
	});

	it("returns fallback text for non-object errors", () => {
		expect(errorToLanguageReport("oops")).toEqual({
			kind: "syntax",
			source: "svelte",
			text: "Unknown error",
		});
	});
});
