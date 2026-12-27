import fc from "fast-check";
import type {
	BlockContent,
	DefinitionContent,
	ListItem,
	Nodes,
	PhrasingContent,
	TableCell,
	TableRow,
} from "mdast";
import { gfmToMarkdown } from "mdast-util-gfm";
import { toMarkdown } from "mdast-util-to-markdown";

type FlowContent = BlockContent | DefinitionContent;

const maxFlows = 3;
const maxPhrasings = 4;
const maxRootFlows = 5;

const value: fc.Arbitrary<string> = fc.constantFrom(
	"Flint",
	"a linter",
	"https://flint.fyi",
	"(Flint)[https://flint.fyi]",
	"!(Flint)[x.png]",
	"(",
	")",
	"[",
	"]",
	"!",
	"*",
	"`",
	"\\",
	" ",
	"",
);

// Printed without escaping, so the parser sees literal syntax such as GFM autolinks.
const raw: fc.Arbitrary<string> = fc.constantFrom(
	"https://flint.fyi",
	"www.flint.fyi",
	"(Flint)[",
	"!(Flint)[",
	"]",
	"<br>",
);

const url: fc.Arbitrary<string> = fc.constantFrom(
	"https://flint.fyi",
	"https://flint.fyi/#rules",
	"#heading",
	"#missing",
	"./image.png",
	"",
);

const identifier: fc.Arbitrary<string> = fc.constantFrom("a", "flint", "1");

const referenceType = fc.constantFrom("collapsed", "full", "shortcut");

// Each map gets an unmapper so fast-check can shrink trees it didn't generate, such as hoisted ones.
function unmap<Type extends Nodes["type"], Unmapped>(
	type: Type,
	unmapNode: (node: Extract<Nodes, { type: Type }>) => Unmapped,
): (value: unknown) => Unmapped {
	return (value) => {
		if (
			typeof value !== "object" ||
			value === null ||
			!("type" in value) ||
			value.type !== type
		) {
			throw new TypeError(`Expected a ${type} node.`);
		}

		return unmapNode(value as Extract<Nodes, { type: Type }>);
	};
}

const { phrasings } = fc.letrec<{
	phrasing: PhrasingContent;
	phrasings: PhrasingContent[];
}>((tie) => ({
	phrasing: fc.oneof(
		{ depthSize: "small", withCrossShrink: true },
		value.map(
			(text): PhrasingContent => ({ type: "text", value: text }),
			unmap("text", (node) => node.value),
		),
		raw.map(
			(html): PhrasingContent => ({ type: "html", value: html }),
			unmap("html", (node) => node.value),
		),
		value.map(
			(code): PhrasingContent => ({ type: "inlineCode", value: code }),
			unmap("inlineCode", (node) => node.value),
		),
		fc.constant("break" as const).map(
			(type): PhrasingContent => ({ type }),
			unmap("break", (node) => node.type),
		),
		fc.tuple(value, url).map(
			([alt, href]): PhrasingContent => ({ alt, type: "image", url: href }),
			unmap("image", (node) => [node.alt ?? "", node.url] as const),
		),
		fc.tuple(value, identifier, referenceType).map(
			([alt, id, kind]): PhrasingContent => ({
				alt,
				identifier: id,
				label: id,
				referenceType: kind,
				type: "imageReference",
			}),
			unmap(
				"imageReference",
				(node) =>
					[node.alt ?? "", node.identifier, node.referenceType] as const,
			),
		),
		identifier.map(
			(id): PhrasingContent => ({
				identifier: id,
				label: id,
				type: "footnoteReference",
			}),
			unmap("footnoteReference", (node) => node.identifier),
		),
		tie("phrasings").map(
			(children): PhrasingContent => ({ children, type: "emphasis" }),
			unmap("emphasis", (node) => node.children),
		),
		tie("phrasings").map(
			(children): PhrasingContent => ({ children, type: "strong" }),
			unmap("strong", (node) => node.children),
		),
		tie("phrasings").map(
			(children): PhrasingContent => ({ children, type: "delete" }),
			unmap("delete", (node) => node.children),
		),
		fc.tuple(tie("phrasings"), url).map(
			([children, href]): PhrasingContent => ({
				children,
				type: "link",
				url: href,
			}),
			unmap("link", (node) => [node.children, node.url] as const),
		),
		fc.tuple(tie("phrasings"), identifier, referenceType).map(
			([children, id, kind]): PhrasingContent => ({
				children,
				identifier: id,
				label: id,
				referenceType: kind,
				type: "linkReference",
			}),
			unmap(
				"linkReference",
				(node) => [node.children, node.identifier, node.referenceType] as const,
			),
		),
	),
	phrasings: fc.array(tie("phrasing"), { maxLength: maxPhrasings }),
}));

const tableCell = phrasings.map(
	(children): TableCell => ({ children, type: "tableCell" }),
	unmap("tableCell", (node) => node.children),
);

const tableRow = fc.array(tableCell, { maxLength: 4, minLength: 1 }).map(
	(children): TableRow => ({ children, type: "tableRow" }),
	unmap("tableRow", (node) => node.children),
);

const { flow } = fc.letrec<{ flow: FlowContent; flows: FlowContent[] }>(
	(tie) => ({
		flow: fc.oneof(
			{ depthSize: "small", withCrossShrink: true },
			phrasings.map(
				(children): FlowContent => ({ children, type: "paragraph" }),
				unmap("paragraph", (node) => node.children),
			),
			fc.tuple(fc.constantFrom(1, 2, 3, 4, 5, 6), phrasings).map(
				([depth, children]): FlowContent => ({
					children,
					depth,
					type: "heading",
				}),
				unmap("heading", (node) => [node.depth, node.children] as const),
			),
			fc.constant("thematicBreak" as const).map(
				(type): FlowContent => ({ type }),
				unmap("thematicBreak", (node) => node.type),
			),
			fc
				.tuple(
					fc.constantFrom<string | undefined>(undefined, "ts", "md"),
					value,
				)
				.map(
					([lang, code]): FlowContent => ({ lang, type: "code", value: code }),
					unmap(
						"code",
						(node) => [node.lang ?? undefined, node.value] as const,
					),
				),
			fc.tuple(identifier, url).map(
				([id, href]): FlowContent => ({
					identifier: id,
					label: id,
					type: "definition",
					url: href,
				}),
				unmap("definition", (node) => [node.identifier, node.url] as const),
			),
			tie("flows").map(
				(children): FlowContent => ({ children, type: "blockquote" }),
				unmap("blockquote", (node) => node.children),
			),
			fc.tuple(identifier, tie("flows")).map(
				([id, children]): FlowContent => ({
					children,
					identifier: id,
					label: id,
					type: "footnoteDefinition",
				}),
				unmap(
					"footnoteDefinition",
					(node) => [node.identifier, node.children] as const,
				),
			),
			fc
				.tuple(
					fc.boolean(),
					fc.array(
						tie("flows").map(
							(children): ListItem => ({ children, type: "listItem" }),
							unmap("listItem", (node) => node.children),
						),
						{ maxLength: 3, minLength: 1 },
					),
				)
				.map(
					([ordered, children]): FlowContent => ({
						children,
						ordered,
						type: "list",
					}),
					unmap(
						"list",
						(node) => [node.ordered ?? false, node.children] as const,
					),
				),
			fc.array(tableRow, { maxLength: 3, minLength: 1 }).map(
				(children): FlowContent => ({ children, type: "table" }),
				unmap("table", (node) => node.children),
			),
		),
		flows: fc.array(tie("flow"), { maxLength: maxFlows }),
	}),
);

// fast-check only shrinks nodes in place, so it can't replace a parent with its children.
// This tries removing and hoisting nodes first, then fast-check's own shrinks.
// Hoisted trees have no shrink context, so the unmappers above let fast-check keep shrinking them.
class TreeShrinkingArbitrary<T> extends fc.Arbitrary<T> {
	readonly #inner: fc.Arbitrary<T>;
	readonly #simpler: (value: T) => Generator<T>;

	constructor(inner: fc.Arbitrary<T>, simpler: (value: T) => Generator<T>) {
		super();
		this.#inner = inner;
		this.#simpler = simpler;
	}

	override canShrinkWithoutContext(value: unknown): value is T {
		return this.#inner.canShrinkWithoutContext(value);
	}

	override generate(
		random: fc.Random,
		biasFactor: number | undefined,
	): fc.Value<T> {
		return this.#inner.generate(random, biasFactor);
	}

	override shrink(value: T, context: unknown): fc.Stream<fc.Value<T>> {
		return fc
			.stream(this.#simpler(value))
			.map((candidate) => new fc.Value(candidate, undefined))
			.join(this.#inner.shrink(value, context));
	}
}

function* simplerFlow(node: FlowContent): Generator<FlowContent> {
	switch (node.type) {
		case "blockquote":
			for (const children of simplerFlows(node.children)) {
				yield { ...node, children };
			}
			break;
		case "footnoteDefinition":
			for (const children of simplerFlows(node.children)) {
				yield { ...node, children };
			}
			break;
		case "heading":
			for (const children of simplerPhrasings(node.children)) {
				yield { ...node, children };
			}
			break;
		case "list":
			for (const children of simplerItems(
				node.children,
				{ minLength: 1 },
				simplerListItem,
			)) {
				yield { ...node, children };
			}
			break;
		case "paragraph":
			for (const children of simplerPhrasings(node.children)) {
				yield { ...node, children };
			}
			break;
		case "table":
			for (const children of simplerItems(
				node.children,
				{ minLength: 1 },
				simplerTableRow,
			)) {
				yield { ...node, children };
			}
			break;
	}
}

function simplerFlows(
	flows: FlowContent[],
	maxLength = maxFlows,
): Generator<FlowContent[]> {
	return simplerItems(flows, { maxLength }, simplerFlow, unwrapFlow);
}

function* simplerItems<Item>(
	items: Item[],
	{
		maxLength = Infinity,
		minLength = 0,
	}: { maxLength?: number; minLength?: number },
	simpler: (item: Item) => Generator<Item>,
	unwrap?: (item: Item) => Item[] | undefined,
): Generator<Item[]> {
	for (const [index, item] of items.entries()) {
		const before = items.slice(0, index);
		const after = items.slice(index + 1);
		if (items.length > minLength) {
			yield [...before, ...after];
		}

		const children = unwrap?.(item);
		if (children?.length && items.length - 1 + children.length <= maxLength) {
			yield [...before, ...children, ...after];
		}

		for (const simplerItem of simpler(item)) {
			yield [...before, simplerItem, ...after];
		}
	}
}

function* simplerListItem(item: ListItem): Generator<ListItem> {
	for (const children of simplerFlows(item.children)) {
		yield { ...item, children };
	}
}

function* simplerPhrasing(node: PhrasingContent): Generator<PhrasingContent> {
	if (!("children" in node)) {
		return;
	}

	for (const children of simplerPhrasings(node.children)) {
		yield { ...node, children };
	}
}

function simplerPhrasings(
	phrasings: PhrasingContent[],
): Generator<PhrasingContent[]> {
	return simplerItems(
		phrasings,
		{ maxLength: maxPhrasings },
		simplerPhrasing,
		(node) => ("children" in node ? node.children : undefined),
	);
}

function* simplerTableCell(cell: TableCell): Generator<TableCell> {
	for (const children of simplerPhrasings(cell.children)) {
		yield { ...cell, children };
	}
}

function* simplerTableRow(row: TableRow): Generator<TableRow> {
	for (const children of simplerItems(
		row.children,
		{ minLength: 1 },
		simplerTableCell,
	)) {
		yield { ...row, children };
	}
}

function unwrapFlow(node: FlowContent): FlowContent[] | undefined {
	switch (node.type) {
		case "blockquote":
		case "footnoteDefinition":
			return node.children;
		case "heading":
			return [{ children: node.children, type: "paragraph" }];
		case "list":
			return node.children.flatMap((item) => item.children);
		case "table":
			return node.children.flatMap((row) =>
				row.children.map((cell): FlowContent => ({
					children: cell.children,
					type: "paragraph",
				})),
			);
		default:
			return undefined;
	}
}

export const markdownArbitrary = new TreeShrinkingArbitrary(
	fc.array(flow, { maxLength: maxRootFlows }),
	(flows) => simplerFlows(flows, maxRootFlows),
).map((children) =>
	toMarkdown({ children, type: "root" }, { extensions: [gfmToMarkdown()] }),
);
