import { parse } from "svelte/compiler";
import { describe, expect, it } from "vitest";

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
		// "line1\nline2\n<div" — unclosed <div> tag, error at line 3 col 4 (character offset 16)
		let parseError: unknown;
		try {
			parse("line1\nline2\n<div", { loose: false, modern: true });
		} catch (error) {
			parseError = error;
		}
		const result = errorToLanguageReport(parseError);

		expect(result.text).toBe((parseError as { message: string }).message);
		expect(result.range).toEqual({ begin: 16, end: 16 });
		expect(result.source).toBe("svelte");
	});

	it("returns fallback text for non-object errors", () => {
		expect(errorToLanguageReport("oops")).toEqual({
			kind: "syntax",
			source: "svelte",
			text: "Unknown error",
		});
	});
});
