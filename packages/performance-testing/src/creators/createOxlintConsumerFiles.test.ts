import { describe, expect, it } from "vitest";

import { createOxlintConsumerFiles } from "./createOxlintConsumerFiles.ts";

describe(createOxlintConsumerFiles, () => {
	it("pins both of Oxlint's packages when they're installed", async () => {
		const { packageFile } = await createOxlintConsumerFiles();

		expect(packageFile).toMatchObject({
			dependencies: {
				oxlint: expect.stringMatching(/^\d+\./),
				"oxlint-tsgolint": expect.stringMatching(/^\d+\./),
			},
		});
	});
});
