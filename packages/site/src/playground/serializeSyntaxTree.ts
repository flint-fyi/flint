import type { PlaygroundAstNode } from "./types.ts";

interface SyntaxTreeNode {
	type: string;
}

const positionKeys = new Set(["loc", "position"]);
const textKeys = new Set(["name", "property", "value"]);

/**
 * Serializes a tree whose nodes have a `type` and a `loc` or `position` with offsets, as CSS and YAML trees do.
 */
export function serializeSyntaxTree(node: SyntaxTreeNode): PlaygroundAstNode {
	const entries = Object.entries(node) as [string, unknown][];
	const properties: PlaygroundAstNode["properties"] = {};
	let end = 0;
	let start = 0;
	let text: string | undefined;

	for (const [key, value] of entries) {
		if (positionKeys.has(key)) {
			end = getOffset(value, "end");
			start = getOffset(value, "start");
		} else if (Array.isArray(value)) {
			const children = value.filter(isNode).map(serializeSyntaxTree);

			if (children.length) {
				properties[key] = children;
			}
		} else if (isNode(value)) {
			properties[key] = serializeSyntaxTree(value);
		} else if (
			text === undefined &&
			textKeys.has(key) &&
			(typeof value === "number" || typeof value === "string")
		) {
			text = String(value);
		}
	}

	if (text !== undefined && "unit" in node && typeof node.unit === "string") {
		text += node.unit;
	}

	return {
		end,
		kind: node.type,
		properties,
		start,
		...(text !== undefined && { text }),
	};
}

function getOffset(position: unknown, edge: "end" | "start"): number {
	if (!isRecord(position)) {
		return 0;
	}

	const point = position[edge];

	return isRecord(point) && typeof point.offset === "number" ? point.offset : 0;
}

function isNode(value: unknown): value is SyntaxTreeNode {
	return isRecord(value) && typeof value.type === "string";
}

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null;
}
