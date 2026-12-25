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
			// Coverage isn't collected from the processes and threads that tests start.
			exclude: [
				...defaultExclude,
				"**/*.test-d.ts",
				"**/*.test{Process,Worker}.ts",
				"e2e/tests/**",
			],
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
					setupFiles: ["console-fail-test/setup"],
					snapshotSerializers: name === "e2e" ? ["vitest-ansi-serializer"] : [],
					testTimeout:
						name === "e2e" ? (platform === "win32" ? 60_000 : 20_000) : 30_000,
				},
			}),
		),
	},
});

export default config;
