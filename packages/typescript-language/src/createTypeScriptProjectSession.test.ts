import { describe, expect, it } from "vitest";

import { createVFSLinterHost, type VFSLinterHost } from "@flint.fyi/core";
import { nullThrows } from "@flint.fyi/utils";

import { registerTypeScriptContentMapper } from "./contentMappers.ts";
import { createTypeScriptProjectSession } from "./createTypeScriptProjectSession.ts";
import { getTypeScriptDiagnostics } from "./getTypeScriptDiagnostics.ts";

const configFilePath = "/repo/tsconfig.json";
const indexFilePath = "/repo/src/index.ts";

function createHost(): VFSLinterHost {
	const host = createVFSLinterHost({ caseSensitive: true, cwd: "/repo" });
	host.vfsUpsertFile(
		configFilePath,
		JSON.stringify({
			compilerOptions: { noLib: true, strict: true },
			include: ["src"],
		}),
	);
	host.vfsUpsertFile(indexFilePath, "export const value = 1;");
	return host;
}

describe(createTypeScriptProjectSession, () => {
	it("opens files and resolves their default projects", () => {
		using session = createTypeScriptProjectSession(createHost());

		const snapshot = session.update({ openFiles: [indexFilePath] });

		expect(session.getSnapshot()).toBe(snapshot);
		expect(
			snapshot.getDefaultProjectForFile(indexFilePath)?.configFileName,
		).toBe(configFilePath);
	});

	it("opens configured projects directly", () => {
		using session = createTypeScriptProjectSession(createHost());

		const snapshot = session.update({ openProjects: [configFilePath] });

		expect(
			snapshot
				.getConfiguredProject(configFilePath)
				?.program.getSourceFile(indexFilePath)?.text,
		).toBe("export const value = 1;");
	});

	it.each([
		[2, true],
		[1, false],
	])(
		"finds %d files for paths that differ in case when the host's case sensitivity is %s",
		(expected, caseSensitive) => {
			const host = createVFSLinterHost({ caseSensitive, cwd: "/repo" });
			host.vfsUpsertFile(
				configFilePath,
				JSON.stringify({
					compilerOptions: { noLib: true },
					files: ["a.ts", "A.ts"],
				}),
			);
			host.vfsUpsertFile("/repo/a.ts", "export {};");
			host.vfsUpsertFile("/repo/A.ts", "export {};");
			using session = createTypeScriptProjectSession(host);

			const snapshot = session.update({ openProjects: [configFilePath] });

			expect(
				snapshot
					.getConfiguredProject(configFilePath)
					?.program.getSourceFileNames(),
			).toHaveLength(expected);
		},
	);

	it("opens virtual overlays for authored projects when mappers are registered", () => {
		const host = createHost();
		const authoredConfig = host.readFileSync(configFilePath);
		using unregister = {
			[Symbol.dispose]: registerTypeScriptContentMapper({
				extensions: [".vue"],
				packageName: "unresolved-mapper-is-not-run-without-mapped-files",
			}),
		};
		using session = createTypeScriptProjectSession(host);

		const snapshot = session.update({ openProjects: [configFilePath] });
		const [project] = snapshot.getProjects();

		expect(project?.configFileName).toBe("/repo/tsconfig.flint-overlay.json");
		expect(project?.program.getSourceFile(indexFilePath)?.text).toBe(
			"export const value = 1;",
		);
		expect(host.readFileSync(project?.configFileName ?? "")).toBeUndefined();
		expect(host.readFileSync(configFilePath)).toBe(authoredConfig);
	});

	it("keeps a composite project's default rootDir at the authored config directory when opened through an overlay", () => {
		const host = createHost();
		host.vfsUpsertFile(
			configFilePath,
			JSON.stringify({
				compilerOptions: {
					composite: true,
					noLib: true,
					outDir: "dist",
				},
				include: ["src"],
			}),
		);
		using unregister = {
			[Symbol.dispose]: registerTypeScriptContentMapper({
				extensions: [".vue"],
				packageName: "unused-mapper",
			}),
		};
		using session = createTypeScriptProjectSession(host);

		const snapshot = session.update({ openProjects: [configFilePath] });
		const [project] = snapshot.getProjects();

		// TS6059: 'rootDir' is expected to contain all source files.
		expect(
			getTypeScriptDiagnostics(
				nullThrows(project, "Expected the overlay project.").program,
				indexFilePath,
			).map((diagnostic) => diagnostic.code),
		).not.toContain(6059);
	});

	it("parses JSONC natively and keeps inherited includes relative to the authored configs", () => {
		const host = createVFSLinterHost({ caseSensitive: true, cwd: "/repo" });
		const appConfigFilePath = "/repo/packages/app/tsconfig.json";
		const appFilePath = "/repo/packages/app/src/app.ts";
		host.vfsUpsertFile(
			"/repo/config/base.json",
			'{ // relative to this base config\n "include": ["../packages/app/src"] }',
		);
		host.vfsUpsertFile(
			appConfigFilePath,
			'{ // JSONC must be parsed by tsgo\n "extends": "../../config/base.json", "compilerOptions": { "noLib": true } }',
		);
		host.vfsUpsertFile(appFilePath, "export const app = true;");
		using unregister = {
			[Symbol.dispose]: registerTypeScriptContentMapper({
				extensions: [".vue"],
				packageName: "unused-mapper",
			}),
		};
		using session = createTypeScriptProjectSession(host);

		const snapshot = session.update({ openProjects: [appConfigFilePath] });
		const [project] = snapshot.getProjects();

		expect(project?.program.getSourceFile(appFilePath)?.text).toBe(
			"export const app = true;",
		);
	});

	it("resolves referenced projects and copied relative reference paths", () => {
		const host = createVFSLinterHost({ caseSensitive: true, cwd: "/repo" });
		const appConfigFilePath = "/repo/packages/app/tsconfig.json";
		const coreConfigFilePath = "/repo/packages/core/tsconfig.json";
		const coreFilePath = "/repo/packages/core/core.ts";
		host.vfsUpsertFile(
			appConfigFilePath,
			JSON.stringify({
				compilerOptions: { noLib: true },
				files: [],
				references: [{ path: "../core" }],
			}),
		);
		host.vfsUpsertFile(
			coreConfigFilePath,
			JSON.stringify({ compilerOptions: { composite: true, noLib: true } }),
		);
		host.vfsUpsertFile(coreFilePath, "export const core = true;");
		using unregister = {
			[Symbol.dispose]: registerTypeScriptContentMapper({
				extensions: [".vue"],
				packageName: "unused-mapper",
			}),
		};
		using session = createTypeScriptProjectSession(host);

		const snapshot = session.update({ openProjects: [appConfigFilePath] });
		const [project] = snapshot.getProjects();

		expect(project?.parsedCommandLine.projectReferences).toMatchObject([
			{ path: "/repo/packages/core" },
		]);
	});

	it("refreshes mapper registrations after an existing session is updated", () => {
		const host = createHost();
		using session = createTypeScriptProjectSession(host);
		session.update({ openProjects: [configFilePath] });
		using unregister = {
			[Symbol.dispose]: registerTypeScriptContentMapper({
				extensions: [".vue"],
				packageName: "unused-mapper",
			}),
		};

		const mappedSnapshot = session.update({ openProjects: [configFilePath] });
		const mappedProject = session.getProjectForFile("/repo/src/component.vue");

		expect(mappedProject?.configFileName).toBe(
			"/repo/tsconfig.flint-overlay.json",
		);
		expect(mappedProject?.program.getSourceFile(indexFilePath)?.text).toBe(
			"export const value = 1;",
		);
		expect(mappedSnapshot.getProjects()).toContain(mappedProject);
	});

	it("continues parsing an authored config through repeated edits", () => {
		const host = createHost();
		using unregister = {
			[Symbol.dispose]: registerTypeScriptContentMapper({
				extensions: [".vue"],
				packageName: "unused-mapper",
			}),
		};
		using session = createTypeScriptProjectSession(host);
		session.update({ openProjects: [configFilePath] });

		for (let revision = 0; revision < 20; revision += 1) {
			host.vfsUpsertFile(
				configFilePath,
				`{ // revision ${revision}\n "compilerOptions": { "noLib": true }, "include": ["src"] }`,
			);
			const snapshot = session.update({ changed: [configFilePath] });
			expect(snapshot.getProjects()).toHaveLength(1);
		}
	});

	it("refreshes overlay references when an authored config changes", () => {
		const host = createVFSLinterHost({ caseSensitive: true, cwd: "/repo" });
		const firstConfigFilePath = "/repo/first/tsconfig.json";
		const secondConfigFilePath = "/repo/second/tsconfig.json";
		for (const referencedConfigFilePath of [
			firstConfigFilePath,
			secondConfigFilePath,
		]) {
			host.vfsUpsertFile(
				referencedConfigFilePath,
				JSON.stringify({ compilerOptions: { composite: true, noLib: true } }),
			);
		}
		host.vfsUpsertFile(
			configFilePath,
			JSON.stringify({ files: [], references: [{ path: "./first" }] }),
		);
		using unregister = {
			[Symbol.dispose]: registerTypeScriptContentMapper({
				extensions: [".vue"],
				packageName: "unused-mapper",
			}),
		};
		using session = createTypeScriptProjectSession(host);
		const firstSnapshot = session.update({ openProjects: [configFilePath] });
		expect(
			firstSnapshot.getProjects()[0]?.parsedCommandLine.projectReferences,
		).toMatchObject([{ path: "/repo/first" }]);
		host.vfsUpsertFile(
			configFilePath,
			JSON.stringify({ files: [], references: [{ path: "./second" }] }),
		);

		const secondSnapshot = session.update({ changed: [configFilePath] });

		expect(
			secondSnapshot
				.getProjects()
				.find((project) =>
					project.configFileName?.endsWith(".flint-overlay.json"),
				)?.parsedCommandLine.projectReferences,
		).toMatchObject([{ path: "/repo/second" }]);
	});

	it("resolves a mapped file to the referenced project that contains it when its nearest config is a solution config", () => {
		const host = createVFSLinterHost({ caseSensitive: true, cwd: "/repo" });
		const mappedFilePath = "/repo/src/Component.vue";
		host.vfsUpsertFile(
			configFilePath,
			JSON.stringify({
				files: [],
				references: [
					{ path: "./tsconfig.json" },
					{ path: "./missing" },
					{ path: "./tsconfig.other.json" },
					{ path: "./tsconfig.partial.json" },
					{ path: "./configs/app" },
				],
			}),
		);
		host.vfsUpsertFile(
			"/repo/configs/app/tsconfig.json",
			JSON.stringify({
				compilerOptions: { noLib: true },
				include: ["../../src"],
			}),
		);
		host.vfsUpsertFile(
			"/repo/tsconfig.other.json",
			JSON.stringify({ compilerOptions: { noLib: true }, include: ["other"] }),
		);
		host.vfsUpsertFile(
			"/repo/tsconfig.partial.json",
			JSON.stringify({
				compilerOptions: { noLib: true },
				files: ["src/index.ts"],
			}),
		);
		host.vfsUpsertFile(indexFilePath, "export const value = 1;");
		host.vfsUpsertFile("/repo/src/helper.ts", "export const helper = 1;");
		host.vfsUpsertFile("/repo/other/other.ts", "export const other = 1;");
		host.vfsUpsertFile(mappedFilePath, "<template></template>");
		using unregister = {
			[Symbol.dispose]: registerTypeScriptContentMapper({
				extensions: [".vue"],
				packageName: "unused-mapper",
			}),
		};
		using session = createTypeScriptProjectSession(host);

		session.update({ openFiles: [mappedFilePath] });
		const mappedProject = session.getProjectForFile(mappedFilePath);

		expect(mappedProject?.configFileName).toBe(
			"/repo/configs/app/tsconfig.flint-overlay.json",
		);
		expect(session.getProjectForFile(indexFilePath)).toBe(mappedProject);
	});

	it("resolves a file to its overlay project when the overlay contains the file", () => {
		using unregister = {
			[Symbol.dispose]: registerTypeScriptContentMapper({
				extensions: [".vue"],
				packageName: "unused-mapper",
			}),
		};
		using session = createTypeScriptProjectSession(createHost());
		session.update({ openProjects: [configFilePath] });

		session.update({ changed: [indexFilePath], openFiles: [indexFilePath] });

		expect(session.getProjectForFile(indexFilePath)?.configFileName).toBe(
			"/repo/tsconfig.flint-overlay.json",
		);
	});

	it("resolves a file to the default project when its config's overlay does not contain the file", () => {
		const host = createHost();
		const looseFilePath = "/repo/loose.ts";
		host.vfsUpsertFile(looseFilePath, "export const loose = 1;");
		using unregister = {
			[Symbol.dispose]: registerTypeScriptContentMapper({
				extensions: [".vue"],
				packageName: "unused-mapper",
			}),
		};
		using session = createTypeScriptProjectSession(host);
		session.update({ openProjects: [configFilePath] });

		session.update({ changed: [looseFilePath], openFiles: [looseFilePath] });

		expect(session.getProjectForFile(looseFilePath)?.id).toBe(
			"/dev/null/inferred",
		);
	});

	it("resolves a mapped file to the first referenced project when no referenced project contains it", () => {
		const host = createVFSLinterHost({ caseSensitive: true, cwd: "/repo" });
		const mappedFilePath = "/repo/stories/Story.vue";
		host.vfsUpsertFile(
			configFilePath,
			JSON.stringify({
				files: [],
				references: [
					{ path: "./tsconfig.other.json" },
					{ path: "./tsconfig.app.json" },
				],
			}),
		);
		host.vfsUpsertFile(
			"/repo/tsconfig.app.json",
			JSON.stringify({ compilerOptions: { noLib: true }, include: ["src"] }),
		);
		host.vfsUpsertFile(
			"/repo/tsconfig.other.json",
			JSON.stringify({ compilerOptions: { noLib: true }, include: ["other"] }),
		);
		host.vfsUpsertFile(indexFilePath, "export const value = 1;");
		host.vfsUpsertFile("/repo/other/other.ts", "export const other = 1;");
		host.vfsUpsertFile(mappedFilePath, "<template></template>");
		using unregister = {
			[Symbol.dispose]: registerTypeScriptContentMapper({
				extensions: [".vue"],
				packageName: "unused-mapper",
			}),
		};
		using session = createTypeScriptProjectSession(host);

		session.update({ openFiles: [mappedFilePath] });

		expect(session.getProjectForFile(mappedFilePath)?.configFileName).toBe(
			"/repo/tsconfig.other.flint-overlay.json",
		);
	});

	it("resolves a mapped file to its nearest solution config when none of its references exist", () => {
		const host = createVFSLinterHost({ caseSensitive: true, cwd: "/repo" });
		const mappedFilePath = "/repo/src/Component.vue";
		host.vfsUpsertFile(
			configFilePath,
			JSON.stringify({ files: [], references: [{ path: "./missing" }] }),
		);
		host.vfsUpsertFile(mappedFilePath, "<template></template>");
		using unregister = {
			[Symbol.dispose]: registerTypeScriptContentMapper({
				extensions: [".vue"],
				packageName: "unused-mapper",
			}),
		};
		using session = createTypeScriptProjectSession(host);

		session.update({ openFiles: [mappedFilePath] });

		expect(session.getProjectForFile(mappedFilePath)?.configFileName).toBe(
			"/repo/tsconfig.flint-overlay.json",
		);
	});

	it("resolves no project for a mapped file when no config is above it", () => {
		const host = createVFSLinterHost({ caseSensitive: true, cwd: "/repo" });
		const mappedFilePath = "/elsewhere/Component.vue";
		host.vfsUpsertFile(mappedFilePath, "<template></template>");
		using unregister = {
			[Symbol.dispose]: registerTypeScriptContentMapper({
				extensions: [".vue"],
				packageName: "unused-mapper",
			}),
		};
		using session = createTypeScriptProjectSession(host);

		const snapshot = session.update({ openFiles: [mappedFilePath] });

		expect(session.getProjectForFile(mappedFilePath)).toBeUndefined();
		expect(snapshot.getProjects()).toEqual([]);
	});

	it("throws when an authored config cannot be parsed while mappers are registered", () => {
		const host = createHost();
		host.vfsUpsertFile(configFilePath, "{");
		using unregister = {
			[Symbol.dispose]: registerTypeScriptContentMapper({
				extensions: [".vue"],
				packageName: "unused-mapper",
			}),
		};
		using session = createTypeScriptProjectSession(host);

		expect(() => session.update({ openProjects: [configFilePath] })).toThrow(
			`Could not parse TypeScript config: ${configFilePath}`,
		);
	});

	it("uses default lookup when no registered extension applies", () => {
		using session = createTypeScriptProjectSession(createHost());
		const snapshot = session.update({ openFiles: [indexFilePath] });

		expect(session.getProjectForFile(indexFilePath)).toBe(
			snapshot.getDefaultProjectForFile(indexFilePath),
		);
	});

	it("resolves files outside every configured project to the inferred project", () => {
		const host = createHost();
		const looseFilePath = "/repo/loose.ts";
		host.vfsUpsertFile(looseFilePath, "export const loose = 1;");
		using session = createTypeScriptProjectSession(host);
		const snapshot = session.update({
			openFiles: [indexFilePath, looseFilePath],
		});

		expect(session.getProjectForFile(indexFilePath)?.configFileName).toBe(
			configFilePath,
		);
		expect(session.getProjectForFile(looseFilePath)).toBe(
			snapshot.getDefaultProjectForFile(looseFilePath),
		);
		expect(session.getProjectForFile(looseFilePath)?.id).toBe(
			"/dev/null/inferred",
		);
	});

	it.each([
		["a solution-style config", { files: [], references: [{ path: "./src" }] }],
		[
			"a composite config",
			{
				compilerOptions: { composite: true, noLib: true },
				files: ["src/index.ts"],
			},
		],
		["an empty config", { include: [] }],
	])(
		"resolves a file to the inferred project when its nearest config is %s that excludes the file",
		(_, nearestConfig) => {
			const host = createVFSLinterHost({ caseSensitive: true, cwd: "/repo" });
			const looseFilePath = "/repo/build.config.ts";
			host.vfsUpsertFile(configFilePath, JSON.stringify(nearestConfig));
			host.vfsUpsertFile(
				"/repo/src/tsconfig.json",
				JSON.stringify({
					compilerOptions: { composite: true, noLib: true },
					files: ["index.ts"],
				}),
			);
			host.vfsUpsertFile(indexFilePath, "export const value = 1;");
			host.vfsUpsertFile(looseFilePath, "export const loose = 1;");
			using session = createTypeScriptProjectSession(host);

			session.update({ openFiles: [looseFilePath] });

			expect(session.getProjectForFile(looseFilePath)?.id).toBe(
				"/dev/null/inferred",
			);
		},
	);

	it.each([
		// TS18068: Content mappers require the '--runExternalCode' command line flag to be enabled.
		[18_068, "does not run", false, "resolved-mapper"],
		// TS18075: The content mapper package could not be resolved.
		[18_075, "runs", true, "unresolved-mapper"],
	])(
		"reports TS%s when the session %s external code and a config names a content mapper",
		(code, _, runExternalCode, mapperPackage) => {
			const host = createHost();
			host.vfsUpsertFile("/repo/src/file.mapped", "");
			host.vfsUpsertFile(
				"/repo/node_modules/resolved-mapper/package.json",
				JSON.stringify({
					name: "resolved-mapper",
					typescript: { contentMapper: { exec: ["node", "./index.js"] } },
					version: "1.0.0",
				}),
			);
			host.vfsUpsertFile(
				configFilePath,
				JSON.stringify({
					compilerOptions: { noLib: true },
					contentMappers: [{ extensions: [".mapped"], package: mapperPackage }],
					include: ["src"],
				}),
			);
			using session = createTypeScriptProjectSession(host, { runExternalCode });

			session.update({ openFiles: [indexFilePath] });

			expect(
				getTypeScriptDiagnostics(
					nullThrows(
						session.getProjectForFile(indexFilePath),
						"Expected the configured project.",
					).program,
					indexFilePath,
				).map((diagnostic) => diagnostic.code),
			).toContain(code);
		},
	);

	it("keeps answering existence probes for hosts that may shadow the disk", () => {
		const host = createHost();
		// Files only the host knows about have to reach TypeScript through the
		// delegated file system: it cannot find them on disk.
		host.vfsUpsertFile("/repo/src/other.ts", "export const other = 2;");
		using session = createTypeScriptProjectSession(host);
		const snapshot = session.update({ openProjects: [configFilePath] });

		expect(
			snapshot
				.getConfiguredProject(configFilePath)
				?.program.getSourceFileNames(),
		).toEqual(["/repo/src/index.ts", "/repo/src/other.ts"]);
	});

	it("replaces snapshots and propagates changed files", () => {
		const host = createHost();
		using session = createTypeScriptProjectSession(host);
		const first = session.update({ openProjects: [configFilePath] });
		const firstProject = first.getConfiguredProject(configFilePath);
		expect(firstProject).toBeDefined();
		if (!firstProject) {
			throw new Error("Expected the configured project to be open.");
		}
		const firstChecker = firstProject.checker;
		host.vfsUpsertFile(indexFilePath, "export const value = 2;");

		const second = session.update({ changed: [indexFilePath] });

		expect(second).not.toBe(first);
		expect(
			second
				.getConfiguredProject(configFilePath)
				?.program.getSourceFile(indexFilePath)?.text,
		).toBe("export const value = 2;");
		expect(first.isDisposed()).toBe(true);
		expect(() => first.getProjects()).toThrow(/disposed/i);
		expect(() => firstProject.program.getSourceFile(indexFilePath)).toThrow();
		expect(() => firstChecker.getTypeAtPosition(indexFilePath, 0)).toThrow();
	});

	it("propagates deleted files when the host no longer has them", () => {
		const host = createHost();
		const deletedFilePath = "/repo/src/deleted.ts";
		host.vfsUpsertFile(deletedFilePath, "export const deleted = true;");
		using session = createTypeScriptProjectSession(host);
		session.update({ openProjects: [configFilePath] });
		host.vfsDeleteFile(deletedFilePath);

		const snapshot = session.update({});

		expect(
			snapshot
				.getConfiguredProject(configFilePath)
				?.program.getSourceFile(deletedFilePath),
		).toBeUndefined();
	});

	it("disposes the current snapshot and tolerates repeated disposal", () => {
		const session = createTypeScriptProjectSession(createHost());
		const snapshot = session.update({ openFiles: [indexFilePath] });

		session[Symbol.dispose]();

		expect(snapshot.isDisposed()).toBe(true);
		expect(() => {
			session[Symbol.dispose]();
		}).not.toThrow();
	});
});
