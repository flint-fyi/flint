import { describe, expect, it } from "vitest";

import { currentCheckout } from "../options.ts";
import { createESLintConsumerFiles } from "./createESLintConsumerFiles.ts";

describe(createESLintConsumerFiles, () => {
	it("gives the tsgo backend Flint's own TypeScript when one is installed", async () => {
		const { packageFile } = await createESLintConsumerFiles(
			currentCheckout.path,
		);

		expect(packageFile).toMatchObject({
			dependencies: {
				"@typescript/native": expect.stringMatching(/^npm:typescript@7\./),
				eslint: expect.stringMatching(/^\d+\./),
				tsrs: expect.stringMatching(/^\d+\./),
				typescript: expect.stringMatching(/^npm:@typescript\/typescript6@6\./),
			},
		});
	});
});
