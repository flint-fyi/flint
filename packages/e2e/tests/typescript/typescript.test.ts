import { describe, expect, it } from "vitest";

import { normalizeOutput, runFlint } from "../utils.ts";

const cwd = import.meta.dirname;

describe("typescript", () => {
	it("should find TypeScript lint issues", async () => {
		const { exitCode, stdout } = await runFlint(cwd);

		expect(exitCode).toBe(1);
		expect(normalizeOutput(stdout, cwd)).toMatchInlineSnapshot(`
			"<grey>Linting with <cyan><bold>flint.config.ts</bold><grey>...</fg>

			<underline>packages/e2e/tests/typescript/fixtures/src/with-issues.ts</underline>
			<grey>  2:2</fg>  Debugger statements should not be used in production code.  <yellow><link url=https://flint.fyi/rules/ts/debuggerstatements/>ts/debuggerStatements</link></fg>

			<red>✖ Found <bold>1 report</bold> across <bold>1 file</bold>.
			</fg>
			<grey>Finished in <time> on 2 files with 137 rules.
			</fg>"
		`);
	});
});
