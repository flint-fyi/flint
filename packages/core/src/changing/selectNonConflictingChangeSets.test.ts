import { describe, expect, it } from "vitest";

import type { ResolvedChangeSet } from "../types/changes.ts";
import { selectNonConflictingChangeSets } from "./selectNonConflictingChangeSets.ts";

describe(selectNonConflictingChangeSets, () => {
	it("applies a change set to every file it changes when it conflicts in none of them", () => {
		const renameInSource = { range: { begin: 4, end: 5 }, text: "b" };
		const renameInOther = { range: { begin: 0, end: 1 }, text: "b" };
		const fixInOther = { range: { begin: 6, end: 7 }, text: "c" };
		const rename: ResolvedChangeSet = new Map([
			["/other.ts", { patches: [renameInOther] }],
			["/source.ts", { patches: [renameInSource] }],
		]);

		expect(
			selectNonConflictingChangeSets([
				rename,
				new Map([["/other.ts", { patches: [fixInOther] }]]),
			]),
		).toEqual(
			new Map([
				[
					"/other.ts",
					[{ patches: [renameInOther] }, { patches: [fixInOther] }],
				],
				["/source.ts", [{ patches: [renameInSource] }]],
			]),
		);
	});

	it("keeps a file's part of a change set when it has no patches", () => {
		const fixInSource = { range: { begin: 0, end: 1 }, text: "a" };

		expect(
			selectNonConflictingChangeSets([
				new Map([
					["/other.ts", { patches: [] }],
					["/source.ts", { patches: [fixInSource] }],
				]),
			]),
		).toEqual(
			new Map([
				["/other.ts", [{ patches: [] }]],
				["/source.ts", [{ patches: [fixInSource] }]],
			]),
		);
	});

	it("drops a change set from every file when it conflicts in one, freeing what it blocked elsewhere", () => {
		const fixInSource = { range: { begin: 0, end: 5 }, text: "a" };
		const renameInSource = { range: { begin: 4, end: 5 }, text: "b" };
		const renameInOther = { range: { begin: 0, end: 1 }, text: "b" };
		const fixInOther = { range: { begin: 0, end: 3 }, text: "c" };

		expect(
			selectNonConflictingChangeSets([
				new Map([["/source.ts", { patches: [fixInSource] }]]),
				new Map([
					["/other.ts", { patches: [renameInOther] }],
					["/source.ts", { patches: [renameInSource] }],
				]),
				new Map([["/other.ts", { patches: [fixInOther] }]]),
			]),
		).toEqual(
			new Map([
				["/other.ts", [{ patches: [fixInOther] }]],
				["/source.ts", [{ patches: [fixInSource] }]],
			]),
		);
	});

	it("drops each change set in a chain where dropping one makes the next conflict", () => {
		const chained = (from: number, to: number): ResolvedChangeSet =>
			new Map([
				[
					`/${from}.ts`,
					{ patches: [{ range: { begin: 0, end: 2 }, text: "a" }] },
				],
				[
					`/${to}.ts`,
					{ patches: [{ range: { begin: 3, end: 5 }, text: "b" }] },
				],
			]);
		const blocked = (file: number): ResolvedChangeSet =>
			new Map([
				[
					`/${file}.ts`,
					{ patches: [{ range: { begin: 1, end: 4 }, text: "c" }] },
				],
			]);

		const selected = selectNonConflictingChangeSets([
			chained(1, 2),
			blocked(1),
			chained(2, 3),
			blocked(2),
			new Map([
				["/3.ts", { patches: [{ range: { begin: 2, end: 4 }, text: "d" }] }],
			]),
		]);

		expect(
			Array.from(selected, ([filePath, fileChangeSets]) => [
				filePath,
				fileChangeSets.map(({ patches }) => patches[0]?.text),
			]),
		).toEqual([
			["/1.ts", ["c"]],
			["/2.ts", ["c"]],
			["/3.ts", ["d"]],
		]);
	});
});
