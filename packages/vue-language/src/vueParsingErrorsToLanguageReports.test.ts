import { describe, expect, it } from "vitest";

import { vueParsingErrorsToLanguageReports } from "./vueParsingErrorsToLanguageReports.ts";

describe("vueParsingErrorsToLanguageReports", () => {
	it("sets source to vue", () => {
		const [report] = vueParsingErrorsToLanguageReports([
			new SyntaxError("broken"),
		]);

		expect(report).toMatchObject({
			code: "VUE",
			source: "vue",
			text: "VUE: SyntaxError - broken",
		});
	});
});
