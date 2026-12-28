import type {
	ArrayNode,
	MemberNode,
	ObjectNode,
	StringNode,
	ValueNode,
} from "@humanwhocodes/momoa";
import sortPackageJson from "sort-package-json";
import { z } from "zod/v4";

import type { CharacterReportRange } from "@flint.fyi/core";
import { getNodeRange, jsonLanguage } from "@flint.fyi/json-language";

import { getPackageProperties } from "../getPackageProperties.ts";
import { ruleCreator } from "../ruleCreator.ts";

const defaultCollections = [
	"bundleDependencies",
	"bundledDependencies",
	"config",
	"cpu",
	"dependencies",
	"devDependencies",
	"files",
	"keywords",
	"optionalDependencies",
	"os",
	"overrides",
	"peerDependencies",
	"peerDependenciesMeta",
	"scripts",
];

interface Collection {
	entries: CollectionEntry[];
	isScripts: boolean;
	key: string;
}

interface CollectionEntry {
	name: string;
	nameRange: CharacterReportRange;
	range: CharacterReportRange;
}

function getArrayCollection(
	node: ArrayNode,
	key: string,
): Collection | undefined {
	const values = node.elements.map((element) => element.value);
	if (!values.every((value): value is StringNode => value.type === "String")) {
		return undefined;
	}

	return {
		entries: values.map((value) => {
			const range = getNodeRange(value);
			return { name: value.value, nameRange: range, range };
		}),
		isScripts: false,
		key,
	};
}

function getCollections(node: ValueNode, key: string): Collection[] {
	if (node.type === "Object") {
		return [
			getObjectCollection(node, key),
			...node.members.flatMap((member) =>
				getCollections(member.value, `${key}.${getMemberName(member)}`),
			),
		];
	}

	if (node.type !== "Array") {
		return [];
	}

	const arrayCollection = getArrayCollection(node, key);
	if (arrayCollection) {
		return [arrayCollection];
	}

	return node.elements.flatMap(({ value }) =>
		value.type === "Object" ? [getObjectCollection(value, `${key}.*`)] : [],
	);
}

function getMemberName({ name }: MemberNode): string {
	return name.type === "String" ? name.value : name.name;
}

function getObjectCollection(node: ObjectNode, key: string): Collection {
	return {
		entries: node.members.map((member) => ({
			name: getMemberName(member),
			nameRange: getNodeRange(member.name),
			range: getNodeRange(member),
		})),
		isScripts: key === "scripts" || key.endsWith(".scripts"),
		key,
	};
}

// npm applies `files` patterns in order, so moving a negated pattern can change what's published.
function hasNegatedFiles({ entries, key }: Collection): boolean {
	return key === "files" && entries.some(({ name }) => name.startsWith("!"));
}

function sortEntries(
	{ entries, isScripts }: Collection,
	customOrder: string[] = [],
): CollectionEntry[] {
	const names = entries.map((entry) => entry.name);
	const naturalOrder = isScripts ? sortScriptNames(names) : names.toSorted();
	const ranks = new Map(
		[...new Set([...customOrder, ...naturalOrder])].map((name, index) => [
			name,
			index,
		]),
	);

	return entries.toSorted(
		(a, b) => (ranks.get(a.name) ?? 0) - (ranks.get(b.name) ?? 0),
	);
}

function sortScriptNames(names: string[]): string[] {
	return Object.keys(
		sortPackageJson({
			scripts: Object.fromEntries(names.map((name) => [name, ""])),
		}).scripts,
	);
}

export default ruleCreator.createRule(jsonLanguage, {
	about: {
		description:
			"Enforces that package.json collections are declared in a consistent order.",
		id: "packageCollectionsOrder",
		presets: ["sorting"],
	},
	messages: {
		customOrder: {
			primary: "`{{ collection }}` is not sorted in the configured order.",
			secondary: [
				"This project configures a specific order for this collection.",
				"Entries not listed in that order should come after the listed entries.",
			],
			suggestions: ["Reorder the entries to match the configured order."],
		},
		lexicographicalOrder: {
			primary: "`{{ collection }}` is not sorted in lexicographical order.",
			secondary: [
				"Keeping collections sorted avoids unrelated changes in diffs when a package manager re-sorts them.",
			],
			suggestions: ["Reorder the entries lexicographically."],
		},
		scriptsOrder: {
			primary:
				"`{{ collection }}` is not sorted in lexicographical order and grouped by lifecycle.",
			secondary: [
				"Keeping `pre` and `post` scripts next to the script they wrap shows the order in which they run.",
			],
			suggestions: [
				"Reorder the scripts lexicographically, with each `pre` and `post` script around its base script.",
			],
		},
	},
	options: {
		collections: z
			.array(
				z.union([
					z.string(),
					z.object({
						key: z
							.string()
							.describe("The package property containing the collection."),
						order: z
							.array(z.string())
							.describe(
								"Entries to place first, in order. Unlisted entries come after them in the default order.",
							),
					}),
				]),
			)
			.default(defaultCollections)
			.describe("Package properties whose entries should be sorted."),
	},
	setup(context) {
		return {
			visitors: {
				Document(node, { options, sourceText }) {
					const customOrders = new Map(
						options.collections.map((collection) =>
							typeof collection === "string"
								? [collection, undefined]
								: [collection.key, collection.order],
						),
					);

					const collections = (getPackageProperties(node) ?? []).flatMap(
						(property) =>
							getCollections(property.value, getMemberName(property)),
					);

					for (const collection of collections) {
						if (
							!customOrders.has(collection.key) ||
							hasNegatedFiles(collection)
						) {
							continue;
						}

						const customOrder = customOrders.get(collection.key);
						const sortedEntries = sortEntries(collection, customOrder);
						const moves = collection.entries.flatMap((entry, index) => {
							const replacement = sortedEntries[index];
							return replacement && replacement !== entry
								? [{ entry, replacement }]
								: [];
						});

						const [firstMove] = moves;
						if (!firstMove) {
							continue;
						}

						context.report({
							data: { collection: collection.key },
							fix: moves.map(({ entry, replacement }) => ({
								range: entry.range,
								text: sourceText.slice(
									replacement.range.begin,
									replacement.range.end,
								),
							})),
							message: customOrder
								? "customOrder"
								: collection.isScripts
									? "scriptsOrder"
									: "lexicographicalOrder",
							range: firstMove.entry.nameRange,
						});
					}
				},
			},
		};
	},
});
