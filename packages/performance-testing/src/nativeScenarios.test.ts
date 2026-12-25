import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";

import { execa } from "execa";
import { describe, expect, it } from "vitest";

import {
	createNativeScenarioFiles,
	getScenarioDirectory,
	nativeCacheLocation,
	nativeScenarios,
} from "./nativeScenarios.ts";

describe("native timing scenarios", () => {
	// These scenarios' scripts are written for POSIX shells.
	it.skipIf(process.platform === "win32").each([
		[0, 0],
		[1, 0],
		[2, 1],
	])(
		"fills the cache and exits with a failure only when Flint crashes with %i",
		async (exitCode, expected) => {
			const warm = nativeScenarios.find(({ slug }) => slug === "warm");
			const actual = await execa({
				reject: false,
				shell: true,
			})(warm?.prepare?.(`echo filled; (exit ${exitCode})`) ?? "");

			expect(actual).toMatchObject({ exitCode: expected, stdout: "filled" });
		},
	);

	it.skipIf(process.platform === "win32")(
		"only changes one file after linting when preparing the changed scenario",
		async () => {
			const changed = nativeScenarios.find(({ slug }) => slug === "changed");
			const directory = await fs.mkdtemp(
				path.join(os.tmpdir(), "flint-changed-"),
			);

			try {
				await fs.mkdir(path.join(directory, "src"));
				await fs.writeFile(
					path.join(directory, "benchmark-input.ts"),
					"input;",
				);
				await fs.writeFile(path.join(directory, nativeCacheLocation), "stale");
				const linted = await execa({ cwd: directory, shell: true })(
					changed?.prepare?.("cat src/index.ts") ?? "",
				);

				expect(linted.stdout).toBe("input;");
				expect(await fs.readdir(directory)).not.toContain(nativeCacheLocation);
				expect(
					(await fs.readFile(path.join(directory, "src/index.ts"))).toString(),
				).toBe('input;\nfor (const key in ["changed"]) {}\n');
			} finally {
				await fs.rm(directory, { force: true, recursive: true });
			}
		},
	);

	it.each(nativeScenarios)("creates a package file for $label", (scenario) => {
		expect(createNativeScenarioFiles(scenario)["package.json"]).toEqual([
			'{"type":"module"}',
			"json",
		]);
	});

	it.each(["astro", "svelte", "vue"] as const)(
		"creates a runnable %s project",
		(language) => {
			const scenario = nativeScenarios.find(({ slug }) => slug === language);

			if (!scenario) {
				throw new Error(`Missing ${language} scenario.`);
			}

			expect(Object.keys(createNativeScenarioFiles(scenario))).toEqual([
				"flint.config.ts",
				"package.json",
				"src",
				"tsconfig.json",
			]);
			expect(
				Object.keys(createNativeScenarioFiles(scenario).src ?? {}),
			).toHaveLength(128);
			expect(
				new Set(
					Object.values(createNativeScenarioFiles(scenario).src ?? {}).map(
						(file) => JSON.stringify(file),
					),
				).size,
			).toBe(2);
			expect(
				Object.values(createNativeScenarioFiles(scenario).src ?? {}).every(
					(file) => Array.isArray(file) && file[1] === "html",
				),
			).toBe(true);
		},
	);
});

describe(getScenarioDirectory, () => {
	it("prefixes the slug when given a scenario", () => {
		expect(
			getScenarioDirectory({
				label: "Cold project startup",
				language: "typescript",
				rules: 1,
				slug: "cold",
			}),
		).toBe("native-cold");
	});
});
