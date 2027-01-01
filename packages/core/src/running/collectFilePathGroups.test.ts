/* eslint-disable perfectionist/sort-maps */
import { describe, expect, it, vi } from "vitest";

import { createVFSLinterHost } from "../host/createVFSLinterHost.ts";
import { createLanguage } from "../languages/createLanguage.ts";
import { RuleCreator } from "../rules/RuleCreator.ts";
import type { AnyRule } from "../types/rules.ts";
import { collectFilePathGroups } from "./collectFilePathGroups.ts";

const host = createVFSLinterHost({ caseSensitive: true, cwd: "/root" });
const ruleCreator = new RuleCreator({
	docs: (ruleId) => `https://example.com/${ruleId}`,
	pluginId: "test",
	presets: [],
});

describe(collectFilePathGroups, () => {
	it("keeps each file's languages together in the order each language wants", () => {
		const groupFilePaths = vi.fn(() => [["b.ts", "a.ts"], ["c.ts"]]);
		const plain = createStubRule("plain");
		const grouped = createStubRule("grouped", groupFilePaths);

		const groups = collectFilePathGroups(
			new Map<AnyRule, Map<string, unknown>>([
				[
					plain,
					new Map([
						["d.md", {}],
						["c.ts", {}],
						["a.ts", {}],
						["b.ts", {}],
						["unrequested.md", {}],
					]),
				],
				[
					grouped,
					new Map([
						["a.ts", {}],
						["b.ts", {}],
						["c.ts", {}],
						["unrequested.ts", {}],
					]),
				],
			]),
			host,
			new Set(["a.ts", "b.ts", "c.ts", "d.md"]),
		);

		expect(groupFilePaths).toHaveBeenCalledWith(["a.ts", "b.ts", "c.ts"], host);
		expect(groups.map((group) => [...group])).toEqual([
			[
				[plain.language, ["a.ts", "b.ts"]],
				[grouped.language, ["b.ts", "a.ts"]],
			],
			[
				[plain.language, ["c.ts"]],
				[grouped.language, ["c.ts"]],
			],
			[[plain.language, ["d.md"]]],
		]);
	});

	it("puts a file in one group when several languages group it", () => {
		const first = createStubRule("first", () => [["a.ts", "b.ts"]]);
		const second = createStubRule("second", () => [["a.ts"], ["b.ts", "c.ts"]]);

		const groups = collectFilePathGroups(
			new Map<AnyRule, Map<string, unknown>>([
				[
					first,
					new Map([
						["a.ts", {}],
						["b.ts", {}],
					]),
				],
				[
					second,
					new Map([
						["a.ts", {}],
						["b.ts", {}],
						["c.ts", {}],
					]),
				],
			]),
			host,
			new Set(["a.ts", "b.ts", "c.ts"]),
		);

		expect(groups.map((group) => [...group])).toEqual([
			[
				[first.language, ["a.ts", "b.ts"]],
				[second.language, ["a.ts", "b.ts"]],
			],
			[[second.language, ["c.ts"]]],
		]);
	});
});

function createStubRule(name: string, groupFilePaths?: () => string[][]) {
	return ruleCreator.createRule(
		createLanguage({
			about: { name },
			createFileFactory: vi.fn(),
			...(groupFilePaths && { groupFilePaths }),
		}),
		{
			about: { description: "", id: name },
			messages: { "": { primary: "", secondary: [], suggestions: [] } },
			setup: () => ({}),
		},
	);
}
