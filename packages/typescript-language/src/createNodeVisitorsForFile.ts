import { NodeFlags, type Node, type SyntaxKind } from "typescript-native/ast";

import {
	groupFileVisitors,
	type FileVisitors,
	type FileVisitorSubscription,
	type RuleVisitor,
	type SubscriptionsByName,
} from "@flint.fyi/core";

import type { TypeScriptNodesByName, TypeScriptNodeVisitors } from "./nodes.ts";
import { NodeSyntaxKinds } from "./nodeSyntaxKinds.ts";
import type { TypeScriptFileServices } from "./types/services.ts";
import { getAuthoredNode } from "./utils/getAuthoredNode.ts";

/**
 * All visitor subscriptions for a file, along with the callback to run on them.
 */
export interface NodeVisitorsForFile {
	enter: NodeVisitorSubscriptionsByKind | undefined;
	exit: NodeVisitorSubscriptionsByKind | undefined;
	visit: (node: Node) => void;
}

/**
 * For each node, the visitor subscriptions that will run when that node is visited.
 */
export type NodeVisitorSubscriptions = FileVisitorSubscription<
	never,
	TypeScriptFileServices
>[];

/**
 * Each entry's `kind` must be the SyntaxKind of the same name.
 */
type NodesKeyedByKind<NodesByName> = {
	[Name in keyof NodesByName]: Name extends keyof typeof SyntaxKind
		? { kind: (typeof SyntaxKind)[Name] }
		: never;
};

/**
 * Fails to compile if a node map has an entry whose `kind` doesn't match its name.
 */
type CheckedNodesByKind<NodesByName extends NodesKeyedByKind<NodesByName>> =
	NodesByName;

/**
 * For each node kind that has visitors registered, its associated subscriptions.
 */
type NodeVisitorSubscriptionsByKind = Partial<
	Record<SyntaxKind, NodeVisitorSubscriptions>
>;

/**
 * Given all rule visitors for a file, collects them into a single {@link NodeVisitorsForFile}.
 */
export function createNodeVisitorsForFile(
	fileVisitors: readonly FileVisitors<
		TypeScriptNodeVisitors,
		TypeScriptFileServices
	>[],
): NodeVisitorsForFile | undefined {
	const grouped = groupFileVisitors<
		CheckedNodesByKind<TypeScriptNodesByName>,
		TypeScriptFileServices
	>(fileVisitors);
	const enter = grouped.enter && createSubscriptionsByKind(grouped.enter);
	const exit = grouped.exit && createSubscriptionsByKind(grouped.exit);

	if (!enter && !exit) {
		return undefined;
	}

	const visitTypeScript = createVisit(enter, exit);

	const visitJavaScript = (node: Node): void => {
		const entering = enter?.[node.kind];
		if (entering !== undefined) {
			runNodeVisitorSubscriptions(entering, node);
		}

		node.forEachChild(visitJavaScriptChild);

		const exiting = exit?.[node.kind];
		if (exiting !== undefined) {
			runNodeVisitorSubscriptions(exiting, node);
		}
	};

	const visitJavaScriptChild = (child: Node): void => {
		const authored = getAuthoredNode(child);
		if (authored) {
			visitJavaScript(authored);
		}
	};

	return {
		enter,
		exit,
		// Only JavaScript files contain JSDoc casts, so every other file only
		// skips the few nodes TypeScript synthesizes, such as the modifiers of
		// nested namespaces.
		visit: (node) => {
			if (node.flags & NodeFlags.JavaScriptFile) {
				visitJavaScript(node);
			} else {
				visitTypeScript(node);
			}
		},
	};
}

/**
 * Runs subscriptions that were registered under `node.kind`'s name.
 */
export function runNodeVisitorSubscriptions(
	subscriptions: NodeVisitorSubscriptions,
	node: Node,
): void {
	// Callers pass the subscriptions registered under node.kind's name, and CheckedNodesByKind
	// ensures that name's AST type has that kind, but typescript's Node isn't a union TypeScript can narrow.
	for (const { services, visitor } of subscriptions) {
		(visitor as RuleVisitor<Node, TypeScriptFileServices>)(node, services);
	}
}

function createSubscriptionsByKind(
	group: SubscriptionsByName<TypeScriptNodesByName, TypeScriptFileServices>,
): NodeVisitorSubscriptionsByKind {
	const byKind = Object.create(null) as NodeVisitorSubscriptionsByKind;

	for (const [name, subscriptions] of group.subscriptions) {
		// Names come from visitor keys typed as TypeScriptNodesByName keys, with any :exit suffix removed.
		byKind[NodeSyntaxKinds[name as keyof TypeScriptNodesByName]] =
			subscriptions;
	}

	return byKind;
}

function createVisit(
	enter: NodeVisitorSubscriptionsByKind | undefined,
	exit: NodeVisitorSubscriptionsByKind | undefined,
): (node: Node) => void {
	if (!enter) {
		const visit = (node: Node): void => {
			if (node.flags & NodeFlags.Reparsed) {
				return;
			}

			node.forEachChild(visit);

			const exiting = exit?.[node.kind];
			if (exiting !== undefined) {
				runNodeVisitorSubscriptions(exiting, node);
			}
		};

		return visit;
	}

	const visit = exit
		? (node: Node): void => {
				if (node.flags & NodeFlags.Reparsed) {
					return;
				}

				const entering = enter[node.kind];
				if (entering !== undefined) {
					runNodeVisitorSubscriptions(entering, node);
				}

				node.forEachChild(visit);

				const exiting = exit[node.kind];
				if (exiting !== undefined) {
					runNodeVisitorSubscriptions(exiting, node);
				}
			}
		: (node: Node): void => {
				if (node.flags & NodeFlags.Reparsed) {
					return;
				}

				const entering = enter[node.kind];
				if (entering !== undefined) {
					runNodeVisitorSubscriptions(entering, node);
				}

				node.forEachChild(visit);
			};

	return visit;
}
