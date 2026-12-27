import { describe, expect, it } from "vitest";

import {
	getPluginName,
	getRuleAbout,
	getRuleAboutSafe,
	getRuleOptions,
} from "./getRuleAbout.ts";

describe(getPluginName, () => {
	it("returns the display name for a plugin ID", () => {
		expect(getPluginName("package-json")).toBe("PackageJSON");
		expect(getPluginName("ts")).toBe("TypeScript");
	});

	it("throws for an unknown plugin ID", () => {
		expect(() => getPluginName("unknown")).toThrow(
			"Unknown Flint plugin: unknown.",
		);
	});

	it("throws for an inherited object property", () => {
		expect(() => getPluginName("toString")).toThrow(
			"Unknown Flint plugin: toString.",
		);
	});
});

describe(getRuleAbout, () => {
	it("returns the about data of a rule in a plugin with a different package name", () => {
		expect(getRuleAbout("flint", "pluginRuleOrdering")).toMatchObject({
			id: "pluginRuleOrdering",
			pluginId: "flint",
			presets: ["stylisticStrict"],
		});
	});

	it("throws for an unknown rule", () => {
		expect(() => getRuleAbout("ts", "notARule")).toThrow(
			"Unknown rule for ts: notARule.",
		);
	});
});

describe(getRuleAboutSafe, () => {
	it("returns the about data of a Vue rule", () => {
		expect(getRuleAboutSafe("vue", "vForKeys")?.description).toBe(
			"Reports v-for directives without a valid key binding.",
		);
	});

	it("returns undefined for an unknown plugin", () => {
		expect(getRuleAboutSafe("notAPlugin", "vForKeys")).toBeUndefined();
	});
});

describe(getRuleOptions, () => {
	it("returns a JSON Schema for each of a rule's options", () => {
		expect(getRuleOptions("ts", "arrayTypes")).toEqual({
			style: {
				default: "array",
				description: expect.any(String),
				enum: ["array", "array-simple", "generic"],
				type: "string",
			},
		});
	});

	it("returns no options for a rule without any", () => {
		expect(getRuleOptions("ts", "debuggerStatements")).toEqual({});
	});

	it("returns no options for an unknown rule", () => {
		expect(getRuleOptions("ts", "notARule")).toEqual({});
	});
});
