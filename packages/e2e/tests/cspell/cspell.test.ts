import { describe, expect, it } from "vitest";

import { normalizeOutput, runFlint } from "../utils.ts";

const cwd = import.meta.dirname;

describe("cspell", () => {
	it("should find spelling errors across multiple file types", async () => {
		const { exitCode, stdout } = await runFlint(cwd);

		expect(exitCode).toBe(1);
		// cspell:disable
		expect(normalizeOutput(stdout, cwd)).toMatchInlineSnapshot(`
			"<grey>Linting with <cyan><bold>flint.config.ts</bold><grey>...</fg>

			<underline>packages/e2e/tests/cspell/fixtures/CONTRIBUTING.md</underline>
			<grey>  3:50</fg>   Forbidden or unknown word: "projet".      <yellow><link url=https://flint.fyi/rules/spelling/cspell/>spelling/cspell</link></fg>
			<grey>  7:14</fg>   Forbidden or unknown word: "repositry".   <yellow><link url=https://flint.fyi/rules/spelling/cspell/>spelling/cspell</link></fg>
			<grey>  13:37</fg>  Forbidden or unknown word: "establised".  <yellow><link url=https://flint.fyi/rules/spelling/cspell/>spelling/cspell</link></fg>

			<underline>packages/e2e/tests/cspell/fixtures/src/config.json</underline>
			<grey>  3:3</fg>  Forbidden or unknown word: "descripion".  <yellow><link url=https://flint.fyi/rules/spelling/cspell/>spelling/cspell</link></fg>

			<underline>packages/e2e/tests/cspell/fixtures/src/utils.ts</underline>
			<grey>  3:9</fg>    Forbidden or unknown word: "functon".     <yellow><link url=https://flint.fyi/rules/spelling/cspell/>spelling/cspell</link></fg>
			<grey>  10:19</fg>  Forbidden or unknown word: "diference".   <yellow><link url=https://flint.fyi/rules/spelling/cspell/>spelling/cspell</link></fg>
			<grey>  12:17</fg>  Forbidden or unknown word: "diffarence".  <yellow><link url=https://flint.fyi/rules/spelling/cspell/>spelling/cspell</link></fg>

			<red>✖ Found <bold>7 reports</bold> across <bold>3 files</bold>.
			</fg>
			<grey>Finished in <time> on 4 files with 1 rule.
			</fg>"
		`);
		// cspell:enable
	});
});
