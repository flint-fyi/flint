import { toJSONSchema, type ZodType } from "zod/v4";

import { astro } from "@flint.fyi/astro";
import { browser } from "@flint.fyi/browser";
import { changesets } from "@flint.fyi/changesets";
import type { RuleAbout } from "@flint.fyi/core";
import { css } from "@flint.fyi/css";
import { json } from "@flint.fyi/json";
import { jsx } from "@flint.fyi/jsx";
import { md } from "@flint.fyi/md";
import { next } from "@flint.fyi/next";
import { node } from "@flint.fyi/node";
import { nuxt } from "@flint.fyi/nuxt";
import { packageJson } from "@flint.fyi/package-json";
import { flint } from "@flint.fyi/plugin-flint";
import { react } from "@flint.fyi/react";
import { solid } from "@flint.fyi/solid";
import { spelling } from "@flint.fyi/spelling";
import { svelte } from "@flint.fyi/svelte";
import { ts } from "@flint.fyi/ts";
import { vitest } from "@flint.fyi/vitest";
import { vue } from "@flint.fyi/vue";
import { yaml } from "@flint.fyi/yaml";

import { getFlintRuleId } from "./ruleData.ts";

const plugins = {
	astro,
	browser,
	changesets,
	css,
	flint,
	json,
	jsx,
	md,
	next,
	node,
	nuxt,
	"package-json": packageJson,
	react,
	solid,
	spelling,
	svelte,
	ts,
	vitest,
	vue,
	yaml,
};

export function getPluginNames(): Record<string, string> {
	return Object.fromEntries(
		Object.entries(plugins).map(([pluginId, plugin]) => [
			pluginId,
			plugin.name,
		]),
	);
}

export function getRuleAbouts(): Record<string, RuleAbout> {
	return Object.fromEntries(
		Object.entries(plugins).flatMap(([pluginId, plugin]) =>
			[...plugin.rulesById].map(([ruleId, rule]) => [
				getFlintRuleId(pluginId, ruleId),
				rule.about,
			]),
		),
	);
}

/**
 * Describes the options of each rule that has any, as JSON Schemas keyed by option name.
 */
export function getRuleOptionSchemas(): Record<
	string,
	Record<string, Record<string, unknown>>
> {
	return Object.fromEntries(
		Object.entries(plugins).flatMap(([pluginId, plugin]) =>
			[...plugin.rulesById].flatMap(([ruleId, rule]) =>
				rule.options
					? [
							[
								getFlintRuleId(pluginId, ruleId),
								Object.fromEntries(
									Object.entries(rule.options).map(([name, schema]) => [
										name,
										getJsonSchema(schema),
									]),
								),
							],
						]
					: [],
			),
		),
	);
}

function getJsonSchema(schema: unknown): Record<string, unknown> {
	try {
		return Object.fromEntries(
			Object.entries(toJSONSchema(schema as ZodType, { io: "input" })).filter(
				([key]) => key !== "$schema",
			),
		);
	} catch {
		// Options can use any Standard Schema, and only Zod's can be described.
		return {};
	}
}
