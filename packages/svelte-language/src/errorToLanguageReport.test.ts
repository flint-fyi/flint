import { describe, expect, it } from "vitest";

import {
	errorToLanguageReport,
	errorToSvelteFailure,
} from "./errorToLanguageReport.ts";

describe(errorToSvelteFailure, () => {
	it.each([null, undefined, "Parse failed", 42])(
		"returns an unknown error when the thrown value is %s",
		(error) => {
			expect(errorToSvelteFailure(error)).toEqual({
				message: "Unknown error",
			});
		},
	);

	it("returns only the message when the error has no Svelte position", () => {
		expect(
			errorToSvelteFailure(
				Object.assign(new Error("Codegen failed"), { code: "codegen" }),
			),
		).toEqual({ message: "Codegen failed" });
	});

	it("returns a generic message when a positioned error has no message", () => {
		expect(
			errorToSvelteFailure({
				code: "unexpected_eof",
				start: { character: 6, column: 6, line: 1 },
			}),
		).toEqual({
			code: "unexpected_eof",
			location: { column: 6, line: 1 },
			message: "Codegen error",
			range: { begin: 6, end: 6 },
		});
	});

	it("omits the code when a positioned error's code is not a string", () => {
		expect(
			errorToSvelteFailure({
				code: 1,
				end: { character: 9 },
				message: "Unexpected token",
				start: { character: 5, column: 5, line: 1 },
			}),
		).toEqual({
			location: { column: 5, line: 1 },
			message: "Unexpected token",
			range: { begin: 5, end: 9 },
		});
	});
});

describe(errorToLanguageReport, () => {
	it("reports the file name and message when the error has no Svelte position", () => {
		expect(
			errorToLanguageReport("Component.svelte", new Error("Codegen failed")),
		).toEqual({
			kind: "syntax",
			source: "svelte",
			text: "Component.svelte - Codegen failed",
		});
	});

	it("reports the code, location, and range when the error has a Svelte position", () => {
		expect(
			errorToLanguageReport("Component.svelte", {
				code: "unexpected_eof",
				end: { character: 8 },
				message: "Unexpected end of input",
				start: { character: 6, column: 2, line: 3 },
			}),
		).toEqual({
			code: "unexpected_eof",
			kind: "syntax",
			range: { begin: 6, end: 8 },
			source: "svelte",
			text: "Component.svelte:3:2 - Unexpected end of input",
		});
	});
});
