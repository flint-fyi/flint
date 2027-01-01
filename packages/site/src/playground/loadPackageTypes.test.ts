import { beforeEach, describe, expect, it, vi } from "vitest";

const registry: Record<
	string,
	{
		files: Record<string, string>;
		manifest?: object;
		resolves: string[];
	}
> = {
	"@types/untyped@2.0.0": {
		files: { "/index.d.ts": "export const untyped: string;" },
		resolves: ["latest"],
	},
	"aliased@6.0.0": {
		files: { "/index.d.ts": "export const version: 6;" },
		resolves: ["6.0.0"],
	},
	"compiler@7.0.0": {
		files: { "/index.d.ts": "export const version: 7;" },
		resolves: ["latest"],
	},
	"host@3.0.0": {
		files: { "/index.d.ts": "export const host: 3;" },
		resolves: ["latest"],
	},
	"plugin@1.0.0": {
		files: {
			"/index.d.ts":
				'export * from "./reached.js"; export * from "compiler"; export * from "host";',
			"/reached.d.ts": "export const reached: string;",
			"/unreached.d.ts": "export const unreached: string;",
		},
		manifest: {
			dependencies: { compiler: "npm:aliased@6.0.0" },
			peerDependencies: { host: "^2.0.0" },
		},
		resolves: ["latest"],
	},
	"untyped@1.0.0": {
		files: { "/index.js": "" },
		resolves: ["latest"],
	},
};

function respond(url: string): Response {
	const { hostname, pathname, searchParams } = new URL(url);
	const id = pathname.replace(/^\/(?:v1\/packages\/)?npm\//, "");

	for (const [key, { files, manifest = {}, resolves }] of Object.entries(
		registry,
	)) {
		const version = key.slice(key.lastIndexOf("@") + 1);
		const name = key.slice(0, key.lastIndexOf("@"));

		if (hostname === "cdn.jsdelivr.net" && id.startsWith(`${key}/`)) {
			const fileName = id.slice(key.length);

			return fileName === "/package.json"
				? Response.json({ name, version, ...manifest })
				: new Response(files[fileName]);
		}

		if (id === key) {
			return Response.json({
				files: Object.keys(files).map((fileName) => ({ name: fileName })),
			});
		}

		if (
			id === `${name}/resolved` &&
			resolves.includes(searchParams.get("specifier") ?? "")
		) {
			return Response.json({ version });
		}
	}

	return new Response(undefined, { status: 404 });
}

const mockFetch = vi.fn<(url: string) => Promise<Response>>();

async function loadTypes(code: string): Promise<Record<string, string>> {
	const { loadPackageTypes } = await import("./loadPackageTypes.ts");
	const files = await loadPackageTypes([{ code, name: "index.ts" }], "/root");

	return Object.fromEntries(
		[...files].filter(([path]) => !path.endsWith("/package.json")),
	);
}

describe("loadPackageTypes", () => {
	beforeEach(() => {
		vi.resetModules();
		vi.stubGlobal("fetch", mockFetch);
		mockFetch.mockImplementation((url) => Promise.resolve(respond(url)));

		return (): void => {
			vi.unstubAllGlobals();
		};
	});

	it("doesn't fetch anything for relative imports and path aliases", async () => {
		expect(
			await loadTypes('import "./other"; import "~/other"; import "@/other";'),
		).toEqual({});
		expect(mockFetch).not.toHaveBeenCalled();
	});

	it("loads only reachable files, with dependencies at the versions their package needs", async () => {
		expect(
			await loadTypes(
				'import "compiler"; import "host"; import "plugin"; import "missing";',
			),
		).toEqual({
			"/root/node_modules/compiler/index.d.ts": "export const version: 7;",
			"/root/node_modules/host/index.d.ts": "export const host: 3;",
			"/root/node_modules/plugin/index.d.ts":
				registry["plugin@1.0.0"].files["/index.d.ts"],
			"/root/node_modules/plugin/node_modules/compiler/index.d.ts":
				"export const version: 6;",
			"/root/node_modules/plugin/reached.d.ts": "export const reached: string;",
		});
	});

	it("falls back to @types packages", async () => {
		expect(await loadTypes('import "untyped";')).toEqual({
			"/root/node_modules/@types/untyped/index.d.ts":
				"export const untyped: string;",
		});
	});

	it("leaves out types that fail to load, then retries them", async () => {
		mockFetch.mockRejectedValue(new TypeError("Failed to fetch"));
		expect(await loadTypes('import "host";')).toEqual({});

		mockFetch.mockImplementation((url) => Promise.resolve(respond(url)));
		expect(await loadTypes('import "host";')).toEqual({
			"/root/node_modules/host/index.d.ts": "export const host: 3;",
		});
	});
});
