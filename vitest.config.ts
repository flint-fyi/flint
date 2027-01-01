import { readdirSync } from "node:fs";
import path from "node:path";
import { env, platform } from "node:process";

import {
	defaultExclude,
	defineConfig,
	type ViteUserConfigExport,
} from "vitest/config";

const config: ViteUserConfigExport = defineConfig({
	test: {
		coverage: {
			exclude: [...defaultExclude, "e2e/tests/**"],
			// Relative to each project's root when --project is passed, else the repo root.
			include: ["**/src/**/*.{ts,tsx}"],
			reporter: ["html", "lcov", "text"],
		},
		fsModuleCache: env.CI !== "true",
		projects: readdirSync(path.join(import.meta.dirname, "packages")).map(
			(name) => ({
				resolve: {
					// The site imports its own files with a "~/*" path alias.
					tsconfigPaths: name === "site",
				},
				test: {
					clearMocks: true,
					include: ["**/src/**/*.test.{ts,tsx}", "**/tests/**/*.test.ts"],
					// Module mocks with vi.mock can leak between files that share a worker.
					isolate: [
						"cli",
						"lsp",
						"performance-testing",
						"typescript-language",
					].includes(name),
					name,
					root: path.join(import.meta.dirname, "packages", name),
					setupFiles: [
						"console-fail-test/setup",
						"@flint.fyi/ts-patch/install-patch-hooks",
					],
					snapshotSerializers:
						name === "e2e"
							? ["vitest-ansi-serializer"]
							: name.endsWith("-language")
								? [
										path.join(
											import.meta.dirname,
											"vitest.rawStringSerializer.ts",
										),
									]
								: [],
					testTimeout:
						(name === "e2e" ? 20_000 : 10_000) * (platform === "win32" ? 3 : 1),
				},
			}),
		),
	},
});

export default config;
