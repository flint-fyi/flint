import type * as yamlParser from "yaml-unist-parser";

import { DirectivesCollector, type DirectiveCollection } from "@flint.fyi/core";
import { nullThrows } from "@flint.fyi/utils";

export function parseDirectivesFromYamlFile(
	root: yamlParser.Root,
	sourceText: string,
): DirectiveCollection {
	const collector = new DirectivesCollector(
		getContentStartOffset(root) ?? sourceText.length,
	);

	for (const comment of root.comments) {
		const match = /^\s*flint-(\S+)(?:\s+(.+))?/.exec(comment.value);
		if (!match) {
			continue;
		}

		const [type, selection = ""] = match.slice(1);
		collector.add(
			{
				begin: {
					column: comment.position.start.column - 1,
					line: comment.position.start.line - 1,
					raw: comment.position.start.offset,
				},
				end: {
					column: comment.position.end.column - 1,
					line: comment.position.end.line - 1,
					raw: comment.position.end.offset,
				},
			},
			selection,
			nullThrows(type, "Type is expected to be present by the regex match"),
		);
	}

	return collector.collect();
}

function getContentStartOffset(root: yamlParser.Root): number | undefined {
	const content = root.children
		.flatMap((document) => document.children[1].children)
		.at(0);
	if (!content) {
		return undefined;
	}

	return Math.min(
		...[content, content.anchor, content.tag]
			.filter((node) => !!node)
			.map((node) => node.position.start.offset),
	);
}
