import { afterEach, describe, expect, it, vi } from "vitest";
import ansiSerializer from "vitest-ansi-serializer";

import { printHeader } from "./printHeader.ts";

expect.addSnapshotSerializer(ansiSerializer);

describe("printHeader", () => {
	afterEach(() => {
		vi.unstubAllEnvs();
	});

	it("formats one-based positions and numeric totals", () => {
		vi.stubEnv("FORCE_COLOR", "3");
		vi.stubEnv("NO_COLOR", undefined);
		vi.stubEnv("NODE_DISABLE_COLORS", undefined);
		const output = printHeader(2, 12);

		expect(output).toMatchInlineSnapshot(
			`"[38;2;170;187;238m📌 Displaying Flint reports in </fg>[38;2;187;204;255m--interactive</fg>[38;2;170;187;238m mode (file </fg>[38;2;187;204;255m3</fg>[38;2;170;187;238m of </fg>[38;2;170;187;238m12</fg>[38;2;170;187;238m).</fg>"`,
		);
	});
});
