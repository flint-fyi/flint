interface HastNode {
	children?: HastNode[];
	tagName?: string;
	type: string;
	value?: string;
}

// rehype-raw (via hast-util-raw >=9.2) drops empty text nodes,
// which leaves empty code blocks without the text child that rehype-expressive-code requires.
export function rehypeEmptyCodeText(): (tree: HastNode) => void {
	return function restoreEmptyCodeText(node: HastNode): void {
		if (!node.children) {
			return;
		}

		const [onlyChild] = node.children;
		if (
			node.tagName === "pre" &&
			node.children.length === 1 &&
			onlyChild.tagName === "code" &&
			onlyChild.children?.length === 0
		) {
			onlyChild.children.push({ type: "text", value: "" });
			return;
		}

		for (const child of node.children) {
			restoreEmptyCodeText(child);
		}
	};
}
