import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { createLinterCommand } from "./createLinterCommand.ts";

describe(createLinterCommand, () => {
	let workspace: string;

	beforeEach(async () => {
		workspace = await fs.realpath(
			await fs.mkdtemp(path.join(os.tmpdir(), "flint-workspace-")),
		);

		for (const linter of ["eslint", "flint", "oxlint"]) {
			const packagePath = path.join(workspace, "node_modules", linter);
			await fs.mkdir(packagePath, { recursive: true });
			await fs.writeFile(
				path.join(packagePath, "package.json"),
				'{"bin":"cli.js"}',
			);
		}
	});

	afterEach(async () => {
		await fs.rm(workspace, { force: true, recursive: true });
	});

	it.each([
		["eslint", undefined, []],
		["oxlint", undefined, ["--no-ignore=vcs"]],
		[
			"flint",
			undefined,
			["--cache-ignore", "--skip-formatting", "--skip-language-reports"],
		],
		[
			"flint",
			".cache",
			[
				"--cache-location",
				".cache",
				"--skip-formatting",
				"--skip-language-reports",
			],
		],
	] as const)(
		"runs the workspace's %s when the cache location is %s",
		async (linter, cacheLocation, expected) => {
			expect(
				await createLinterCommand(linter, workspace, cacheLocation),
			).toEqual([
				process.execPath,
				path.join(workspace, "node_modules", linter, "cli.js"),
				...expected,
			]);
		},
	);
});
