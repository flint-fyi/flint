import { styleText } from "node:util";

import { describe, expect, it, vi } from "vitest";
import ansiSerializer from "vitest-ansi-serializer";

import { wrapIfNeeded } from "./wrapIfNeeded.ts";

// Colors in detailed/constants.ts are computed when that module loads.
vi.hoisted(() => {
	vi.stubEnv("FORCE_COLOR", "3");
	vi.stubEnv("NO_COLOR", undefined);
	vi.stubEnv("NODE_DISABLE_COLORS", undefined);
});

expect.addSnapshotSerializer(ansiSerializer);

describe("wrapIfNeeded", () => {
	it("preserves inner colors on continuation lines", () => {
		const output = wrapIfNeeded(
			(text) => styleText("#bbeeff", text),
			"\u001B[38;2;187;204;221mReplace this long expression\u001B[39m",
			20,
		);

		expect(output).toMatchInlineSnapshot(`
			"[38;2;187;238;255m[38;2;187;204;221mReplace this long</fg></fg>
			<grey>│ </fg> [38;2;187;238;255m[38;2;187;204;221mexpression</fg></fg>"
		`);
	});
});
