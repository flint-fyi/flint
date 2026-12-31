// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { PlaygroundAstNode } from "~/playground/types.ts";
import { afterEach, describe, expect, it, vi } from "vitest";

import { PlaygroundAst } from "./PlaygroundAst.tsx";

function createNode(
	kind: string,
	overrides?: Partial<PlaygroundAstNode>,
): PlaygroundAstNode {
	return { end: 9, kind, properties: {}, start: 0, ...overrides };
}

const ast = createNode("SourceFile", {
	properties: {
		statements: [
			createNode("DebuggerStatement", {
				properties: {
					expression: createNode("Identifier", {
						end: 8,
						properties: { child: createNode("Child") },
						start: 3,
						text: "value",
					}),
				},
			}),
		],
	},
});

describe(PlaygroundAst, () => {
	afterEach(cleanup);

	it("renders nested nodes only once their parent is opened", () => {
		render(<PlaygroundAst ast={ast} onSelect={vi.fn()} />);

		expect(screen.queryByText("Child")).toBeNull();

		const details = screen.getByText("Identifier").closest("details");
		if (!details) {
			throw new Error("Expected the node to be inside a details element.");
		}

		details.open = true;
		fireEvent(details, new Event("toggle"));

		expect(screen.getByText("Child").closest("li")?.textContent).toBe(
			"child: Child [0, 9]",
		);
	});

	it("selects a node's range when its kind is clicked", () => {
		const onSelect = vi.fn();
		render(<PlaygroundAst ast={ast} onSelect={onSelect} />);

		fireEvent.click(screen.getByText("DebuggerStatement"));

		expect(onSelect.mock.calls).toEqual([[{ begin: 0, end: 9 }]]);
	});
});
