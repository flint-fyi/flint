import { parse } from "@vue/compiler-dom";
import { describe, expect, it } from "vitest";

import { extractTemplateDirectives } from "./extractTemplateDirectives.ts";

describe(extractTemplateDirectives, () => {
	it("returns an empty selection for a directive without one", () => {
		const actual = extractTemplateDirectives(
			parse("<!-- flint-disable-file -->\n<p>Text</p>\n", { comments: true }),
		);

		expect(actual).toMatchObject([{ selection: "", type: "disable-file" }]);
	});
});
