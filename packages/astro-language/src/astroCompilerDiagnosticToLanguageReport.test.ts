import { parse } from "@astrojs/compiler/sync";
import { assert, describe, expect, it } from "vitest";

import { createReportSnapshot } from "@flint.fyi/rule-tester";

import { astroCompilerDiagnosticToLanguageReport } from "./astroCompilerDiagnosticToLanguageReport.ts";

describe("astroCompilerDiagnosticToLanguageReport", () => {
	it("location.line and location.column are 1-indexed", () => {
		// WARNING_SET_WITH_CHILDREN: set:html with child nodes on line 2
		const sourceText = '<div>\n<div set:html="foo">child</div>';
		const { diagnostics } = parse(sourceText, undefined);

		expect(diagnostics).toHaveLength(1);

		const diagnostic = diagnostics[0];

		assert.ok(diagnostic !== undefined);

		const report = astroCompilerDiagnosticToLanguageReport(
			{ text: sourceText },
			diagnostic,
		);

		expect(report.source).toBe("astro");
		expect(createReportSnapshot(sourceText, [report])).toMatchInlineSnapshot(`
			<div>
			<div set:html="foo">child</div>
			     ~~~~~~~~
			     ASTRO2006: set:html directive will overwrite child nodes. (Remove the child nodes to suppress this warning.)
		`);
	});
});
