import { deflateRawSync, inflateRawSync } from "node:zlib";

import { describe, expect, it } from "vitest";

import { defaultPlaygroundConfig } from "./playgroundConfig.ts";
import {
	decodePlaygroundHash,
	encodePlaygroundHash,
	type PlaygroundState,
} from "./playgroundHash.ts";
import type { PlaygroundConfig } from "./types.ts";

const config: PlaygroundConfig = {
	...defaultPlaygroundConfig,
	ts: { presets: ["logicalStrict"], rules: { debuggerStatements: false } },
};

const savedState = {
	activeFileName: "data.json",
	files: [
		{ code: "export const café = '☕';\n", name: "index.ts" },
		{ code: '{ "a": 1 }', name: "data.json" },
	],
};

const stateHash =
	"#files=q1ZKTC7JLEt1y8xJ9UvMTVWyUkpJLEnUyyrOz1PSUUrLzEktVrKKrlZKzk8BSaZWFOQXlSgk5-cVlygkJ6YdXqlgq6D-aMZUdesYkIY8iBmZeSmpFXolxUq1OnCt1QoxSokxSlYKhgq1CJUI22pjawE";

const state: PlaygroundState = {
	...savedState,
	config: defaultPlaygroundConfig,
};

function decodeHash(hash: string): unknown {
	return JSON.parse(
		inflateRawSync(
			Buffer.from(hash.slice("#files=".length), "base64url"),
		).toString(),
	);
}

function encodeValue(value: unknown): string {
	return `#files=${deflateRawSync(JSON.stringify(value)).toString("base64url")}`;
}

describe(encodePlaygroundHash, () => {
	it("encodes files and the active file as compressed base64url JSON", async () => {
		const hash = await encodePlaygroundHash(state);

		expect(hash).toBe(stateHash);
		expect(decodeHash(hash)).toEqual(savedState);
	});

	it("includes a config that isn't the default one", async () => {
		const hash = await encodePlaygroundHash({ ...state, config });

		expect(decodeHash(hash)).toEqual({ ...savedState, config });
	});
});

describe(decodePlaygroundHash, () => {
	it("decodes files and the active file from a known hash", async () => {
		expect(await decodePlaygroundHash(stateHash)).toEqual(state);
	});

	it("round trips files and the active file", async () => {
		const hash = await encodePlaygroundHash(state);

		expect(hash).toMatch(/^#files=[\w-]+$/);
		expect(await decodePlaygroundHash(hash)).toEqual(state);
	});

	it("round trips a config", async () => {
		const hash = await encodePlaygroundHash({ ...state, config });

		expect(await decodePlaygroundHash(hash)).toEqual({ ...state, config });
	});

	it("reads carriage returns as line feeds, which is all the editor keeps", async () => {
		const state: PlaygroundState = {
			activeFileName: "index.ts",
			config: defaultPlaygroundConfig,
			files: [{ code: "first;\r\nsecond;\rthird;\n", name: "index.ts" }],
		};

		expect(
			await decodePlaygroundHash(await encodePlaygroundHash(state)),
		).toEqual({
			...state,
			files: [{ code: "first;\nsecond;\nthird;\n", name: "index.ts" }],
		});
	});

	it("uses the default config for a hash saved without one", async () => {
		expect(await decodePlaygroundHash(encodeValue(savedState))).toEqual(state);
	});

	it("returns undefined for a hash without files", async () => {
		expect(await decodePlaygroundHash("")).toBeUndefined();
		expect(await decodePlaygroundHash("#overview")).toBeUndefined();
	});

	it("returns false for a corrupted hash", async () => {
		expect(await decodePlaygroundHash("#files=not-valid")).toBe(false);
	});

	it.each([
		["no files", { activeFileName: "index.ts", files: [] }],
		[
			"an unsupported file",
			{ activeFileName: "a.md", files: [{ code: "", name: "a.md" }] },
		],
		[
			"duplicate files",
			{
				activeFileName: "a.ts",
				files: [
					{ code: "", name: "a.ts" },
					{ code: "", name: "a.ts" },
				],
			},
		],
		[
			"an invalid config",
			{ ...savedState, config: { ts: { presets: "logical", rules: {} } } },
		],
		[
			"a reserved file",
			{
				activeFileName: "tsconfig.json",
				files: [{ code: "{}", name: "tsconfig.json" }],
			},
		],
	])("returns false for %s", async (_, value) => {
		expect(await decodePlaygroundHash(encodeValue(value))).toBe(false);
	});

	it("falls back to the first file when the active file is missing", async () => {
		const hash = encodeValue({ ...savedState, activeFileName: "missing.ts" });

		expect(await decodePlaygroundHash(hash)).toEqual({
			...state,
			activeFileName: "index.ts",
		});
	});
});
