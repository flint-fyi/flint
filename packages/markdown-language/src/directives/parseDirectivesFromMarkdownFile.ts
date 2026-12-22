import type { Root, RootContent } from "mdast";
import { visit } from "unist-util-visit";

import { DirectivesCollector, type DirectiveCollection } from "@flint.fyi/core";
import { nullThrows } from "@flint.fyi/utils";

export function parseDirectivesFromMarkdownFile(
	root: Root,
	sourceText: string,
): DirectiveCollection {
	const collector = new DirectivesCollector(
		getContentStartOffset(root) ?? sourceText.length,
	);

	visit(root, "html", (node) => {
		const regex = /<!--([\s\S]*?)-->/g;
		let commentMatch: null | RegExpExecArray;
		while ((commentMatch = regex.exec(node.value)) !== null) {
			const directiveMatch = /^\s*flint-(\S+)(?:\s+(.+))?/.exec(
				nullThrows(
					commentMatch[1],
					"Directive match is expected to be present by the regex match",
				),
			);
			if (!directiveMatch) {
				continue;
			}

			const position = nullThrows(
				node.position,
				"Node position is expected to be present",
			);

			const [type, selection = ""] = directiveMatch.slice(1);
			collector.add(
				{
					begin: {
						column: position.start.column - 1,
						line: position.start.line - 1,
						raw: nullThrows(
							position.start.offset,
							"Node start offset is expected to be present",
						),
					},
					end: {
						column: position.end.column - 1,
						line: position.end.line - 1,
						raw: nullThrows(
							position.end.offset,
							"Node end offset is expected to be present",
						),
					},
				},
				selection,
				nullThrows(type, "Type is expected to be present by the regex match"),
			);
		}
	});

	return collector.collect();
}

function getContentStartOffset(root: Root): number | undefined {
	const content = root.children.find(
		(child) => !isFrontMatter(child) && !isCommentOnlyHtml(child),
	);
	const offset = content?.position?.start.offset;
	if (content?.type !== "html" || offset === undefined) {
		return offset;
	}

	// Directives are positioned at the start of their HTML node, so content has to
	// start before the node for the directives that follow its HTML to be reported.
	return content.value.trimStart().startsWith("<!--") ? offset : offset - 1;
}

function isCommentOnlyHtml(node: RootContent): boolean {
	return (
		node.type === "html" &&
		node.value.replaceAll(/<!--[\s\S]*?-->/g, "").trim() === ""
	);
}

function isFrontMatter(node: RootContent): boolean {
	return node.type === "toml" || node.type === "yaml";
}
