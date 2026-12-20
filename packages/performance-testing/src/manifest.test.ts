import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { readVersions } from "./manifest.ts";

describe(readVersions, () => {
	it("lists linters and type checkers when other packages are installed too", async () => {
		const workspace = await fs.mkdtemp(
			path.join(os.tmpdir(), "flint-workspace-"),
		);

		try {
			for (const directory of [
				"@typescript+typescript6@6.0.2",
				"eslint@10.17.0_jiti@2.0.0",
				"eslint-scope@9.0.0",
				"oxlint-tsgolint@7.0.2009",
				"oxlint@1.98.0_oxlint-tsgolint@7.0.2009",
				"tsrs@7.1.0",
				"typescript-eslint@8.76.0_eslint@10.17.0",
				"typescript@6.0.3",
				"typescript@7.1.2",
			]) {
				await fs.mkdir(path.join(workspace, "node_modules/.pnpm", directory), {
					recursive: true,
				});
			}

			expect(await readVersions(workspace)).toEqual([
				"@typescript/typescript6@6.0.2",
				"eslint@10.17.0",
				"oxlint-tsgolint@7.0.2009",
				"oxlint@1.98.0",
				"tsrs@7.1.0",
				"typescript-eslint@8.76.0",
				"typescript@6.0.3",
				"typescript@7.1.2",
			]);
		} finally {
			await fs.rm(workspace, { force: true, recursive: true });
		}
	});
});
