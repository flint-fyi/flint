/* eslint-disable @typescript-eslint/no-non-null-assertion */
import { describe, expect, it, vi } from "vitest";

import { groupFileVisitors } from "./groupFileVisitors.ts";

describe(groupFileVisitors, () => {
	it("produces enter without exit groups when only enter visitors are provided", () => {
		const visitor = vi.fn();

		const grouped = groupFileVisitors([{ Node: visitor }]);

		expect(grouped.enter!.subscriptions.get("Node")![0]).toBe(visitor);
		expect(grouped.exit).toBeUndefined();
	});

	it("groups subscriptions when multiple rules visit the same node", () => {
		const firstVisitor = vi.fn();
		const secondVisitor = vi.fn();

		const grouped = groupFileVisitors([
			{ Node: firstVisitor },
			{ Node: secondVisitor },
		]);

		expect(grouped.enter!.subscriptions.get("Node")).toEqual([
			firstVisitor,
			secondVisitor,
		]);
	});

	it("omits groups when visitors are undefined", () => {
		const grouped = groupFileVisitors<{ Node: unknown }>([
			// @ts-expect-error -- Projects without exactOptionalPropertyTypes may provide undefined visitors.
			{ Node: undefined },
		]);

		expect(grouped).toEqual({ enter: undefined, exit: undefined });
	});

	it("produces exit without enter groups when only exit visitors are provided", () => {
		const visitor = vi.fn();

		const grouped = groupFileVisitors([{ "Node:exit": visitor }]);

		expect(grouped.enter).toBeUndefined();
		expect(grouped.exit!.subscriptions.get("Node")![0]).toBe(visitor);
	});

	it("produces both enter and exit groups when both visitors are provided", () => {
		const onEnter = vi.fn();
		const onExit = vi.fn();

		const grouped = groupFileVisitors([
			{
				Node: onEnter,
				"Node:exit": onExit,
			},
		]);

		expect(grouped.enter!.subscriptions.get("Node")![0]).toBe(onEnter);
		expect(grouped.exit!.subscriptions.get("Node")![0]).toBe(onExit);
	});
});
