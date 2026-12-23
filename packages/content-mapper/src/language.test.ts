import { describe, expect, it, vi, type Mock } from "vitest";

import type { RuleContext } from "@flint.fyi/core";

import { reportSourceCode } from "./language.ts";

function createContext(): { context: RuleContext<"message">; report: Mock } {
	const report = vi.fn();
	return { context: { report } as unknown as RuleContext<"message">, report };
}

describe(reportSourceCode, () => {
	it("encodes the report's and its fix's ranges when given a single fix", () => {
		const { context, report } = createContext();

		reportSourceCode(context, {
			fix: { range: { begin: 0, end: 2 }, text: "ab" },
			message: "message",
			range: { begin: 3, end: 5 },
		});

		expect(report).toHaveBeenCalledWith({
			fix: [{ range: { begin: -1, end: 2 }, text: "ab" }],
			message: "message",
			range: { begin: -4, end: 5 },
			suggestions: undefined,
		});
	});

	it("encodes only file suggestions' ranges when given suggestions for this and other files", () => {
		const { context, report } = createContext();
		const forFiles = {
			files: { "other.ts": [{ range: { begin: 1, end: 2 }, text: "" }] },
			id: "other",
		};

		reportSourceCode(context, {
			fix: [{ range: { begin: 4, end: 6 }, text: "" }],
			message: "message",
			range: { begin: 0, end: 1 },
			suggestions: [
				{ id: "here", range: { begin: 7, end: 8 }, text: "x" },
				forFiles,
			],
		});

		expect(report).toHaveBeenCalledWith({
			fix: [{ range: { begin: -5, end: 6 }, text: "" }],
			message: "message",
			range: { begin: -1, end: 1 },
			suggestions: [
				{ id: "here", range: { begin: -8, end: 8 }, text: "x" },
				forFiles,
			],
		});
	});

	it("leaves the fix undefined when the report has none", () => {
		const { context, report } = createContext();

		reportSourceCode(context, {
			message: "message",
			range: { begin: 2, end: 3 },
		});

		expect(report).toHaveBeenCalledWith({
			fix: undefined,
			message: "message",
			range: { begin: -3, end: 3 },
			suggestions: undefined,
		});
	});
});
